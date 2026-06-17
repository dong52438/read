"""
Python MCP Server - 执行 Python 代码、数据处理、生成测试报告
配合 Playwright 做自动化脚本的数据处理
"""
from mcp.server import Server, NotificationOptions
from mcp.server.models import InitializationOptions
import mcp.server.stdio
import mcp.types as types
import json
import sys
import io

server = Server("python-exec")

@server.list_tools()
async def handle_list_tools() -> list[types.Tool]:
    return [
        types.Tool(
            name="run_python",
            description="执行 Python 代码并返回结果。适用于：数据处理、计算、生成报告、格式化数据等。",
            inputSchema={
                "type": "object",
                "properties": {
                    "code": {
                        "type": "string",
                        "description": "要执行的 Python 代码",
                    },
                },
                "required": ["code"],
            },
        ),
        types.Tool(
            name="generate_report",
            description="生成 HTML 测试报告。传入 JSON 格式的测试数据，返回 HTML 报告内容。",
            inputSchema={
                "type": "object",
                "properties": {
                    "title": {
                        "type": "string",
                        "description": "报告标题",
                    },
                    "data": {
                        "type": "string",
                        "description": "测试数据的 JSON 字符串",
                    },
                },
                "required": ["title", "data"],
            },
        ),
    ]

@server.call_tool()
async def handle_call_tool(
    name: str, arguments: dict | None
) -> list[types.TextContent]:
    if name == "run_python":
        code = arguments.get("code", "")
        # 捕获 print 输出
        old_stdout = sys.stdout
        sys.stdout = io.StringIO()
        try:
            exec(code, {"__builtins__": __builtins__})
            output = sys.stdout.getvalue()
            return [types.TextContent(type="text", text=output or "执行成功（无输出）")]
        except Exception as e:
            return [types.TextContent(type="text", text=f"执行错误: {str(e)}")]
        finally:
            sys.stdout = old_stdout

    elif name == "generate_report":
        title = arguments.get("title", "测试报告")
        data_str = arguments.get("data", "[]")
        try:
            data = json.loads(data_str)
        except json.JSONDecodeError as e:
            return [types.TextContent(type="text", text=f"JSON 解析错误: {str(e)}")]

        # 生成简单的 HTML 报告
        rows = ""
        for i, item in enumerate(data, 1):
            rows += f"<tr><td>{i}</td>"
            for key in item:
                rows += f"<td>{item[key]}</td>"
            rows += "</tr>\n"

        # 提取表头
        headers = ""
        if data:
            for key in data[0]:
                headers += f"<th>{key}</th>\n"

        html = f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>{title}</title>
    <style>
        body {{ font-family: Arial, sans-serif; margin: 20px; }}
        h1 {{ color: #333; }}
        table {{ border-collapse: collapse; width: 100%; margin-top: 20px; }}
        th, td {{ border: 1px solid #ddd; padding: 8px; text-align: left; }}
        th {{ background-color: #4CAF50; color: white; }}
        tr:nth-child(even) {{ background-color: #f2f2f2; }}
    </style>
</head>
<body>
    <h1>{title}</h1>
    <p>生成时间: 2025-01-01</p>
    <table>
        <thead><tr>{headers}</tr></thead>
        <tbody>{rows}</tbody>
    </table>
</body>
</html>"""
        return [types.TextContent(type="text", text=html)]

    raise ValueError(f"未知工具: {name}")

async def main():
    async with mcp.server.stdio.stdio_server() as (read_stream, write_stream):
        await server.run(
            read_stream,
            write_stream,
            InitializationOptions(
                server_name="python-exec",
                server_version="1.0.0",
                capabilities=server.get_capabilities(
                    notification_options=NotificationOptions(),
                    experimental_capabilities={},
                ),
            ),
        )

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
