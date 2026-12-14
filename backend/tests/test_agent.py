import json

from langchain_core.messages import AIMessage

from backend.agent import Agent, build_tools_system_prompt


class Stub:
    def __init__(self, result):
        self.result = result

    def invoke(self, args):
        return self.result


def run_tool(result):
    agent = Agent()
    agent._tools = {"flights_finder": Stub(result)}
    call = {"name": "flights_finder", "args": {}, "id": "1"}
    out = agent.invoke_tools({"messages": [AIMessage(content="", tool_calls=[call])]})
    return out["messages"][0].content


def test_tool_result_is_json():
    assert json.loads(run_tool([{"price": 5, "ok": True, "x": None}])) == [{"price": 5, "ok": True, "x": None}]


def test_error_string_stays_plain():
    assert run_tool("boom") == "boom"


def test_reply_limit():
    assert Agent()._tools_llm.bound.max_tokens == 4096


def test_prompt_asks_for_rupees():
    prompt = build_tools_system_prompt()
    assert "₹" in prompt and "$" not in prompt


def test_prompt_asks_for_weather_on_every_trip():
    prompt = build_tools_system_prompt()
    assert "weather_finder" in prompt and "every trip" in prompt
    assert "typical" in prompt
