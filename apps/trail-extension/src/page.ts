import { getElementContext } from "react-grab/primitives";

const SOURCE = "trail-pins-page";

function frame(value: {
  functionName?: string;
  fileName?: string;
  lineNumber?: number;
  columnNumber?: number;
}) {
  return {
    functionName: value.functionName ?? null,
    fileName: value.fileName ?? null,
    lineNumber: value.lineNumber ?? null,
    columnNumber: value.columnNumber ?? null,
  };
}

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  const data = event.data as { source?: unknown; type?: unknown; id?: unknown; selector?: unknown };
  if (data?.source !== "trail-pins-content" || data.type !== "context") return;
  if (typeof data.id !== "string" || typeof data.selector !== "string") return;
  const element = document.querySelector(data.selector);
  if (!(element instanceof Element)) {
    window.postMessage({ source: SOURCE, type: "context-result", id: data.id, context: null }, "*");
    return;
  }
  void getElementContext(element).then((context) => {
    const stack = (context.stack ?? []).slice(0, 12).map(frame);
    window.postMessage(
      {
        source: SOURCE,
        type: "context-result",
        id: data.id,
        context: {
          selector: context.selector ?? data.selector,
          htmlPreview: context.htmlPreview.slice(0, 4000),
          componentName: context.componentName,
          styles: context.styles.slice(0, 2000),
          source:
            context.filePath === null
              ? (stack[0] ?? null)
              : {
                  functionName: stack[0]?.functionName ?? null,
                  fileName: context.filePath,
                  lineNumber: context.lineNumber,
                  columnNumber: context.columnNumber,
                },
          stack,
        },
      },
      "*",
    );
  });
});
