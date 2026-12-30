# ----- backend: OpenAI Python SDK (works with any OpenAI-compatible server via OPENAI_BASE_URL) -----
import json
import os

from openai import OpenAI

_client = None


def _get_client():
    global _client
    if _client is None:
        _client = OpenAI()  # reads OPENAI_API_KEY and, optionally, OPENAI_BASE_URL
    return _client


def _chat(messages, model, temperature, tools=None):
    """messages: [{"role", "content", "tool_calls"?, "tool_call_id"?}] -> {"content": str, "tool_calls": [{"id", "name", "args"}]}"""
    prepared = []
    for m in messages:
        if m["role"] == "assistant" and m.get("tool_calls"):
            calls = [
                {"id": c["id"], "type": "function", "function": {"name": c["name"], "arguments": json.dumps(c["args"], ensure_ascii=False)}}
                for c in m["tool_calls"]
            ]
            prepared.append({"role": "assistant", "content": m.get("content") or None, "tool_calls": calls})
        else:
            prepared.append(m)
    kwargs = {"model": model, "messages": prepared, "temperature": temperature}  # some reasoning models do not accept temperature
    if tools:
        kwargs["tools"] = tools
    message = _get_client().chat.completions.create(**kwargs).choices[0].message
    calls = [{"id": c.id, "name": c.function.name, "args": json.loads(c.function.arguments or "{}")} for c in (message.tool_calls or [])]
    return {"content": message.content or "", "tool_calls": calls}


def _embed(texts):
    response = _get_client().embeddings.create(model=os.environ.get("EMBEDDING_MODEL", "text-embedding-3-small"), input=texts)
    return [item.embedding for item in response.data]
