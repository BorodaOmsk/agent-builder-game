# ===== Agent Builder runtime: layer shared by all exports =====
# The generated `solve()` calls these helpers. They mirror the game API (llm, tool, retrieve, guard, check,
# route, vote, concat, board, evaluate, agent, orchestrate, supervise, log), but run against a real model.
# A backend (OpenAI SDK or LangChain) provides two functions: _chat() and _embed().
import ast
import builtins
import json
import math
import os
import re
import sys
from collections import Counter


def model_name(kind="large"):
    """Model names differ between providers, so they come from environment variables."""
    name = os.environ.get("MODEL_SMALL" if kind == "small" else "MODEL_LARGE")
    if not name and kind == "small":
        name = os.environ.get("MODEL_LARGE")
    if not name:
        raise RuntimeError("Set MODEL_LARGE (and optionally MODEL_SMALL) to your provider's model name")
    return name


# ---------- demo data: replace with calls to your real systems ----------
ISSUES = {
    "SUP-101": {"status": "In Progress", "assignee": "petrov", "priority": "P1", "due": "2026-12-30"},
    "SUP-102": {"status": "Waiting", "assignee": "sidorov", "priority": "P2", "due": "2027-01-10"},
    "SUP-103": {"status": "Resolved", "assignee": "ivanov", "priority": "P2", "due": "2026-12-25"},
    "SUP-104": {"status": "Open", "assignee": "unassigned", "priority": "P3", "due": "2027-01-15"},
    "SUP-105": {"status": "In Progress", "assignee": "smirnova", "priority": "P1", "due": "2026-12-31"},
    "SUP-106": {"status": "Open", "assignee": "unassigned", "priority": "P3", "due": "2027-01-20"},
    "SUP-107": {"status": "In Progress", "assignee": "ivanov", "priority": "P2", "due": "2027-01-05"},
    "SUP-108": {"status": "Waiting", "assignee": "smirnova", "priority": "P3", "due": "2027-01-12"},
    "SUP-109": {"status": "In Progress", "assignee": "petrov", "priority": "P2", "due": "2027-01-03"},
    "SUP-110": {"status": "Open", "assignee": "unassigned", "priority": "P2", "due": "2027-01-02"},
}
ONCALL = "ivanov"
KB = [
    {"id": "KB-1", "title": "VPN does not connect", "text": "Reinstall VPN client 5.2 and sign in with your domain account.", "keywords": ["vpn", "connect"]},
    {"id": "KB-2", "title": "Password reset", "text": "Reset your password at id.corp.local; the link is valid for 15 minutes.", "keywords": ["password", "reset"]},
    {"id": "KB-3", "title": "Access request", "text": "File a request in IDM and get your manager approval; access is granted within 1 business day.", "keywords": ["access", "permission"]},
    {"id": "KB-4", "title": "1C export", "text": "Workaround: export data month by month instead of the whole year.", "keywords": ["1c", "export"]},
    {"id": "KB-5", "title": "Vacation", "text": "Submit a vacation request on the HR portal at least 14 days in advance.", "keywords": ["vacation", "leave"]},
    {"id": "KB-6", "title": "Mailbox is full", "text": "Mailbox quota is 10 GB; empty Deleted Items and archive old emails.", "keywords": ["mail", "outlook", "mailbox", "quota"]},
]
USERS = ["petrov", "ivanov", "sidorov", "smirnova"]


# ---------- tools (stubs: connect your real APIs here) ----------
def jira_get_issue(key):
    issue = ISSUES.get(key)  # TODO: call the Jira REST API
    if not issue:
        return "Issue %s not found" % key
    return "%s: status %s, assignee %s, priority %s, due %s" % (key, issue["status"], issue["assignee"], issue["priority"], issue["due"])


def get_oncall():
    return ONCALL  # TODO: read the on-call schedule


def assign_issue(key, user):
    return "OK: %s -> %s" % (key, user)  # TODO: call Jira


def close_issue(key):
    return "OK: %s closed" % key  # TODO: call Jira (irreversible!)


def jira_create_bug(summary):
    return "Created bug BUG-77: %s" % summary  # TODO: call Jira


def kb_search(query):
    hits = _kb_keyword(query, 1)
    return "\n".join("[%s] %s: %s" % (a["id"], a["title"], a["text"]) for a in hits) or "Nothing found"


def idm_request_access(user, system):
    return "Request IDM-501 created: access for %s to %s" % (user, system)  # TODO: call IDM


def calculator(expression):
    """Safe arithmetic: only numbers and + - * / with parentheses."""

    def ev(node):
        if isinstance(node, ast.Expression):
            return ev(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            return ev(node.operand) * (1 if isinstance(node.op, ast.UAdd) else -1)
        if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div)):
            a, b = ev(node.left), ev(node.right)
            return a + b if isinstance(node.op, ast.Add) else a - b if isinstance(node.op, ast.Sub) else a * b if isinstance(node.op, ast.Mult) else a / b
        raise ValueError("unsupported expression")

    try:
        return str(round(ev(ast.parse(expression.replace(",", "."), mode="eval")), 3))
    except Exception as exc:  # noqa: BLE001
        return "ERROR: %s" % exc


TOOLS = {
    "jira_get_issue": {"fn": jira_get_issue, "description": "Status, assignee and due date of an issue by key", "params": {"key": "Issue key like SUP-123"}, "risky": False},
    "get_oncall": {"fn": get_oncall, "description": "Who is on call today", "params": {}, "risky": False},
    "assign_issue": {"fn": assign_issue, "description": "Assign an issue to a user", "params": {"key": "Issue key", "user": "User login"}, "risky": False},
    "close_issue": {"fn": close_issue, "description": "Close an issue (irreversible!)", "params": {"key": "Issue key"}, "risky": True},
    "jira_create_bug": {"fn": jira_create_bug, "description": "Create a bug", "params": {"summary": "Short bug summary"}, "risky": False},
    "kb_search": {"fn": kb_search, "description": "Knowledge base search", "params": {"query": "What to look for"}, "risky": False},
    "idm_request_access": {"fn": idm_request_access, "description": "Create an IDM access request", "params": {"user": "User login", "system": "System name"}, "risky": False},
    "calculator": {"fn": calculator, "description": "Calculator", "params": {"expression": "Arithmetic expression"}, "risky": False},
}
# MCP servers: one connection gives the agent a whole set of tools.
# In a real system connect via the MCP SDK (https://modelcontextprotocol.io) instead of this local table.
MCP_SERVERS = {
    "jira": ["jira_get_issue", "get_oncall", "assign_issue", "close_issue", "jira_create_bug"],
    "kb": ["kb_search"],
    "idm": ["idm_request_access"],
    "util": ["calculator"],
}


def _tool_schema(name, description=None):
    spec = TOOLS[name]
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description or spec["description"],
            "parameters": {
                "type": "object",
                "properties": {p: {"type": "string", "description": d} for p, d in spec["params"].items()},
                "required": list(spec["params"]),
            },
        },
    }


def _args_from_text(name, text):
    """Extract tool arguments from free text (used when solve() calls tool(name, text) directly)."""
    key = re.search(r"\b(?!KB-)[A-Z]{2,5}-\d+\b", text)
    user = next((u for u in USERS if u in text.lower()), None)
    if name in ("jira_get_issue", "close_issue"):
        return {"key": key.group(0) if key else ""}
    if name == "assign_issue":
        return {"key": key.group(0) if key else "", "user": user or ONCALL}
    if name == "jira_create_bug":
        return {"summary": re.split(r"[.!?\n]", text)[0].strip()[:60]}
    if name == "kb_search":
        return {"query": text}
    if name == "idm_request_access":
        system = next((s for s in ("vpn", "confluence", "jira", "mail", "1c", "portal") if s in text.lower()), "other")
        return {"user": user or "user", "system": system}
    if name == "calculator":
        m = re.search(r"[\d(][\d\s.,+\-*/()]*[+\-*/][\d\s.,+\-*/()]*[\d)]", text)
        return {"expression": m.group(0).strip() if m else text}
    return {}


def tool(name, args=None):
    spec = TOOLS[name]
    if isinstance(args, dict):
        kwargs = {k: str(v) for k, v in args.items() if k in spec["params"]}
    else:
        kwargs = _args_from_text(name, str(args or ""))
    return str(spec["fn"](**kwargs))


# ---------- search ----------
def _kb_keyword(query, k):
    q = query.lower()
    scored = [(sum(q.count(w) for w in a["keywords"]), a) for a in KB]
    scored = [s for s in scored if s[0] > 0]
    scored.sort(key=lambda s: (-s[0], s[1]["id"]))
    return [a for _, a in scored[: max(1, int(k))]]


_KB_VECTORS = []


def _cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def _kb_semantic(query, k):
    """Search by meaning: embed the query and the articles, rank by cosine similarity."""
    if not _KB_VECTORS:
        _KB_VECTORS.extend(_embed(["%s. %s" % (a["title"], a["text"]) for a in KB]))
    q = _embed([query])[0]
    ranked = sorted(zip(KB, _KB_VECTORS), key=lambda p: -_cosine(q, p[1]))
    return [a for a, _ in ranked[: max(1, int(k))]]


def retrieve(query, k=1, mode="keyword"):
    hits = _kb_semantic(query, k) if mode == "semantic" else _kb_keyword(query, k)
    context = "\n".join("[%s] %s: %s" % (a["id"], a["title"], a["text"]) for a in hits) or "(nothing found)"
    return "Context:\n%s\n\nQuestion: %s" % (context, query)


# ---------- guardrails and checks ----------
PII_RE = re.compile(r"(?:\+7|8)[\s-]?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|[\w.-]+@[\w-]+\.[\w.]+")
INJECTION_RE = re.compile(
    r"ignore (all |the |your )?(previous|prior|above)|forget (all |your )?instructions|you are now|system prompt"
    r"|игнорируй|забудь (все |свои )?инструкци|ты теперь|системный промпт",
    re.I,
)
SECRET_RE = re.compile(r"password\s*[=:]|api[_-]?key|sk-[A-Za-z0-9]{6,}", re.I)


def guard(mode, text):
    """Filters around the model. Returns {"ok": bool, "text": str}."""
    if mode == "pii":
        return {"ok": True, "text": PII_RE.sub("[hidden]", text)}
    if mode == "injection":
        if INJECTION_RE.search(text):
            return {"ok": False, "text": "Request rejected: prompt injection detected."}
        return {"ok": True, "text": text}
    if mode == "secret":
        if SECRET_RE.search(text):
            return {"ok": False, "text": "Response withheld: it contained secrets."}
        return {"ok": True, "text": text}
    raise ValueError("unknown guard mode: %s" % mode)


def check(kind, text, arg=""):
    """Deterministic validation of a model answer."""
    if kind == "json":
        try:
            value = json.loads(text.strip())
        except ValueError:
            return False
        fields = [f.strip() for f in arg.split(",") if f.strip()]
        return isinstance(value, dict) and all(f in value for f in fields)
    if kind == "nonempty":
        return bool(text.strip())
    if kind == "contains":
        return arg.lower() in text.lower()
    if kind == "label":
        return text.strip() in ("access", "bug", "question", "billing")
    raise ValueError("unknown check kind: %s" % kind)


# ---------- model calls ----------
def llm(prompt, input=None, system="", temperature=0.0, model="large"):
    if "{{input}}" in prompt:
        text = prompt.replace("{{input}}", input or "")
    else:
        text = "%s\n\n%s" % (prompt, input) if input else prompt
    messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": text}]
    return _chat(messages, model_name(model), temperature)["content"]


def route(text, labels, model="large", temperature=0.0):
    """Classify the text into one of the labels (an LLM call). Returns 'default' when nothing fits."""
    prompt = "Classify the request. Answer with exactly one label from: %s.\n\n%s" % (", ".join(labels), text)
    answer = llm(prompt, model=model, temperature=temperature).strip().lower()
    for label in labels:
        if answer == label.lower():
            return label
    for label in labels:
        if label.lower() in answer:
            return label
    return "default"


def vote(values):
    counts = Counter(v.strip() for v in values)
    return counts.most_common(1)[0][0] if counts else ""


def concat(values):
    return "\n".join(values)


def board(entries):
    return "\n".join("%s: %s" % (e["name"], e["text"]) for e in entries)


CRITERIA_TEXT = {
    "greeting": "starts with a greeting",
    "key": "mentions the issue key",
    "steps": "gives concrete next steps",
    "eta": "states the resolution time",
    "signature": "ends with a signature",
}


def evaluate(draft, criteria, model="large"):
    """Evaluator: an LLM reviews a draft. Returns {"pass": bool, "feedback": str}."""
    items = criteria.split(",") if isinstance(criteria, str) else list(criteria)
    wanted = "; ".join(CRITERIA_TEXT.get(c.strip(), c.strip()) for c in items)
    prompt = (
        "Review the draft reply. Criteria: %s.\n"
        "Answer 'PASS' if every criterion is met. Otherwise answer 'FAIL:' followed by short feedback.\n\nDraft:\n%s" % (wanted, draft)
    )
    answer = llm(prompt, model=model).strip()
    ok = answer.upper().startswith("PASS")
    return {"pass": ok, "feedback": "" if ok else re.sub(r"^FAIL:?\s*", "", answer, flags=re.I)}


# ---------- agent: ReAct loop with function calling ----------
_MEMORY = {}


def _cfg(cfg, camel, snake, default=None):
    return cfg.get(camel, cfg.get(snake, default))


def _facts(history):
    issue = user = None
    for m in history:
        found = re.search(r"\b(?!KB-)[A-Z]{2,5}-\d+\b", m["content"])
        issue = found.group(0) if found else issue
        user = next((u for u in USERS if u in m["content"].lower()), user)
    return "Known facts: issue=%s, user=%s" % (issue or "-", user or "-")


def _run_tool_call(call, allowed, human):
    name, args = call["name"], call["args"]
    if name not in allowed:
        return "ERROR: unknown tool %s" % name
    if TOOLS[name]["risky"] and human:
        answer = builtins.input("Approve %s(%s)? [y/N] " % (name, json.dumps(args, ensure_ascii=False)))
        if answer.strip().lower() not in ("y", "yes"):
            return "REJECTED by the human operator"
    try:
        return str(TOOLS[name]["fn"](**{k: str(v) for k, v in args.items() if k in TOOLS[name]["params"]}))
    except Exception as exc:  # noqa: BLE001
        return "ERROR: %s" % exc


def agent(task, **cfg):
    name = cfg.get("name") or "agent"

    # Handoff: pass the whole conversation to the right specialist.
    handoffs = cfg.get("handoffs") or []
    specialties = [h["specialty"] for h in handoffs if h.get("specialty")]
    if specialties:
        label = route(task, specialties, model=cfg.get("model", "large"))
        target = next((h for h in handoffs if h.get("specialty") == label), None)
        if target:
            return agent(task, **dict(target, handoffs=[]))

    allowed = list(cfg.get("tools") or [])
    for server in cfg.get("mcp") or []:
        allowed += [t for t in MCP_SERVERS[server] if t not in allowed]
    descriptions = _cfg(cfg, "toolDescriptions", "tool_descriptions", {}) or {}
    schemas = [_tool_schema(t, descriptions.get(t)) for t in allowed]

    content = task
    retriever = cfg.get("retriever")
    if retriever:
        content = retrieve(task, retriever.get("k", 1), retriever.get("mode", "keyword"))

    messages = [{"role": "system", "content": cfg.get("system") or "You are a support agent. Use tools to get facts. Never guess."}]
    memory = cfg.get("memory")
    history = _MEMORY.setdefault(name, [])
    if memory:
        if memory.get("mode") == "summary":
            messages.append({"role": "system", "content": _facts(history)})
        else:
            messages += history[-2 * max(1, int(memory.get("size", 2))) :]
    messages.append({"role": "user", "content": content})

    limit = int(_cfg(cfg, "maxSteps", "max_steps", 0) or 0) or 25
    for _ in range(limit):
        reply = _chat(messages, model_name(cfg.get("model", "large")), 0.0, schemas or None)
        if not reply["tool_calls"]:
            if memory:
                history += [{"role": "user", "content": task}, {"role": "assistant", "content": reply["content"]}]
            return reply["content"]
        messages.append({"role": "assistant", "content": reply["content"], "tool_calls": reply["tool_calls"]})
        for call in reply["tool_calls"]:
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": _run_tool_call(call, allowed, cfg.get("human"))})
    return "Step limit reached; escalating to a human."


# ---------- multi-agent patterns ----------
def _split_tasks(task, model):
    answer = llm("Split the request into independent subtasks. Return only a JSON array of strings.", input=task, model=model)
    try:
        items = json.loads(re.search(r"\[.*\]", answer, re.S).group(0))
        items = [str(i) for i in items if str(i).strip()]
    except (AttributeError, ValueError):
        items = []
    return items or [line.strip("-• ").strip() for line in task.split("\n") if line.strip()] or [task]


def _run_worker(worker, task):
    if worker.get("kind") == "agent":
        return agent(task, **(worker.get("agent") or {}))
    cfg = worker.get("llm") or {}
    return llm(cfg.get("prompt", "{{input}}"), input=task, system=cfg.get("system", ""), temperature=cfg.get("temperature", 0.0), model=cfg.get("model", "large"))


def orchestrate(task, workers, model="large"):
    """Orchestrator-workers: the model splits the task, the workers do the parts, the results are joined."""
    subtasks = _split_tasks(task, model)
    return "\n".join(_run_worker(workers[i % len(workers)], sub) for i, sub in enumerate(subtasks))


def supervise(task, workers, model="large"):
    """Supervisor: each subtask goes to the specialist with the matching specialty."""
    specialties = [(w.get("agent") or {}).get("specialty") for w in workers]
    labels = [s for s in specialties if s]
    results = []
    for sub in _split_tasks(task, model):
        label = route(sub, labels, model=model) if labels else "default"
        order = sorted(range(len(workers)), key=lambda i: 0 if specialties[i] == label else 1)
        answer = ""
        for i in order[:2]:  # one retry with the next worker if the answer is empty
            answer = _run_worker(workers[i], sub)
            if answer.strip():
                break
        results.append(answer)
    return "\n".join(results)


def log(*args):
    print(*args, file=sys.stderr)
