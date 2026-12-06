// `node --experimental-strip-types` 는 확장자 없는 상대 import("./core")를 못 찾는다.
// 이 파일을 먼저 import 하면 그런 경로에 .ts 를 붙여 다시 찾는다. 그 뒤의 TS 모듈은 `await import()` 로 불러올 것.
import { register } from "node:module";

const hook = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    if (specifier.startsWith(".") && !/\\.[cm]?[jt]sx?$/.test(specifier)) return next(specifier + ".ts", context);
    throw err;
  }
}`;
register("data:text/javascript," + encodeURIComponent(hook));
