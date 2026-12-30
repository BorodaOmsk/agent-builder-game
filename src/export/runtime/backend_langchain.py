# ----- backend: LangChain chat models (the usual companion of LangGraph) -----
import os

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_openai import ChatOpenAI, OpenAIEmbeddings


def _to_langchain(messages):
    result = []
    for m in messages:
        role = m["role"]
        if role == "system":
            result.append(SystemMessage(content=m["content"]))
        elif role == "user":
            result.append(HumanMessage(content=m["content"]))
        elif role == "assistant":
            calls = [{"id": c["id"], "name": c["name"], "args": c["args"], "type": "tool_call"} for c in m.get("tool_calls", [])]
            result.append(AIMessage(content=m.get("content") or "", tool_calls=calls))
        else:
            result.append(ToolMessage(content=m["content"], tool_call_id=m["tool_call_id"]))
    return result


def _chat(messages, model, temperature, tools=None):
    """messages: [{"role", "content", "tool_calls"?, "tool_call_id"?}] -> {"content": str, "tool_calls": [{"id", "name", "args"}]}"""
    chat = ChatOpenAI(model=model, temperature=temperature)  # reads OPENAI_API_KEY / OPENAI_BASE_URL
    if tools:
        chat = chat.bind_tools(tools)
    reply = chat.invoke(_to_langchain(messages))
    content = reply.content
    if not isinstance(content, str):  # content may be a list of parts
        content = "".join(p.get("text", "") if isinstance(p, dict) else str(p) for p in content)
    calls = [{"id": c["id"], "name": c["name"], "args": c["args"]} for c in (reply.tool_calls or [])]
    return {"content": content, "tool_calls": calls}


def _embed(texts):
    return OpenAIEmbeddings(model=os.environ.get("EMBEDDING_MODEL", "text-embedding-3-small")).embed_documents(texts)
