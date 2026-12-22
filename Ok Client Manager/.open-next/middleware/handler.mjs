
import {Buffer} from "node:buffer";
globalThis.Buffer = Buffer;

import {AsyncLocalStorage} from "node:async_hooks";
globalThis.AsyncLocalStorage = AsyncLocalStorage;


const defaultDefineProperty = Object.defineProperty;
Object.defineProperty = function(o, p, a) {
  if(p=== '__import_unsupported' && Boolean(globalThis.__import_unsupported)) {
    return;
  }
  return defaultDefineProperty(o, p, a);
};

  
  
  globalThis.openNextDebug = false;globalThis.openNextVersion = "4.3.1";globalThis.nextVersion = "16.5.2";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __reExport = (target, mod, secondTarget) => (__copyProps(target, mod, "default"), secondTarget && __copyProps(secondTarget, mod, "default"));
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/@opennextjs/aws/dist/utils/error.js
function isOpenNextError(e) {
  try {
    return "__openNextInternal" in e;
  } catch {
    return false;
  }
}
var init_error = __esm({
  "node_modules/@opennextjs/aws/dist/utils/error.js"() {
  }
});

// node_modules/@opennextjs/aws/dist/adapters/logger.js
function debug(...args) {
  if (globalThis.openNextDebug) {
    console.log(...args);
  }
}
function warn(...args) {
  console.warn(...args);
}
function error(...args) {
  if (args.some((arg) => isDownplayedErrorLog(arg))) {
    return debug(...args);
  }
  if (args.some((arg) => isOpenNextError(arg))) {
    const error2 = args.find((arg) => isOpenNextError(arg));
    if (error2.logLevel < getOpenNextErrorLogLevel()) {
      return;
    }
    if (error2.logLevel === 0) {
      return console.log(...args.map((arg) => isOpenNextError(arg) ? `${arg.name}: ${arg.message}` : arg));
    }
    if (error2.logLevel === 1) {
      return warn(...args.map((arg) => isOpenNextError(arg) ? `${arg.name}: ${arg.message}` : arg));
    }
    return console.error(...args);
  }
  console.error(...args);
}
function getOpenNextErrorLogLevel() {
  const strLevel = process.env.OPEN_NEXT_ERROR_LOG_LEVEL ?? "1";
  switch (strLevel.toLowerCase()) {
    case "debug":
    case "0":
      return 0;
    case "error":
    case "2":
      return 2;
    default:
      return 1;
  }
}
var DOWNPLAYED_ERROR_LOGS, isDownplayedErrorLog;
var init_logger = __esm({
  "node_modules/@opennextjs/aws/dist/adapters/logger.js"() {
    init_error();
    DOWNPLAYED_ERROR_LOGS = [
      {
        clientName: "S3Client",
        commandName: "GetObjectCommand",
        errorName: "NoSuchKey"
      }
    ];
    isDownplayedErrorLog = (errorLog) => DOWNPLAYED_ERROR_LOGS.some((downplayedInput) => downplayedInput.clientName === errorLog?.clientName && downplayedInput.commandName === errorLog?.commandName && (downplayedInput.errorName === errorLog?.error?.name || downplayedInput.errorName === errorLog?.error?.Code));
  }
});

// node_modules/@opennextjs/aws/dist/http/util.js
function parseSetCookieHeader(cookies) {
  if (!cookies) {
    return [];
  }
  if (typeof cookies === "string") {
    return cookies.split(/(?<!Expires=\w+),/i).map((c) => c.trim());
  }
  return cookies;
}
function getQueryFromIterator(it) {
  const query = {};
  for (const [key, value] of it) {
    if (key in query) {
      if (Array.isArray(query[key])) {
        query[key].push(value);
      } else {
        query[key] = [query[key], value];
      }
    } else {
      query[key] = value;
    }
  }
  return query;
}
var init_util = __esm({
  "node_modules/@opennextjs/aws/dist/http/util.js"() {
    init_logger();
  }
});

// node_modules/cookie/dist/index.js
var require_dist = __commonJS({
  "node_modules/cookie/dist/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.parseCookie = parseCookie;
    exports.parse = parseCookie;
    exports.stringifyCookie = stringifyCookie;
    exports.stringifySetCookie = stringifySetCookie;
    exports.serialize = stringifySetCookie;
    exports.parseSetCookie = parseSetCookie;
    exports.stringifySetCookie = stringifySetCookie;
    exports.serialize = stringifySetCookie;
    var cookieNameRegExp = /^[\u0021-\u003A\u003C\u003E-\u007E]+$/;
    var cookieValueRegExp = /^[\u0021-\u003A\u003C-\u007E]*$/;
    var domainValueRegExp = /^([.]?[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)([.][a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
    var pathValueRegExp = /^[\u0020-\u003A\u003D-\u007E]*$/;
    var maxAgeRegExp = /^-?\d+$/;
    var __toString = Object.prototype.toString;
    var NullObject = /* @__PURE__ */ (() => {
      const C = function() {
      };
      C.prototype = /* @__PURE__ */ Object.create(null);
      return C;
    })();
    function parseCookie(str, options) {
      const obj = new NullObject();
      const len = str.length;
      if (len < 2)
        return obj;
      const dec = options?.decode || decode;
      let index = 0;
      do {
        const eqIdx = eqIndex(str, index, len);
        if (eqIdx === -1)
          break;
        const endIdx = endIndex(str, index, len);
        if (eqIdx > endIdx) {
          index = str.lastIndexOf(";", eqIdx - 1) + 1;
          continue;
        }
        const key = valueSlice(str, index, eqIdx);
        if (obj[key] === void 0) {
          obj[key] = dec(valueSlice(str, eqIdx + 1, endIdx));
        }
        index = endIdx + 1;
      } while (index < len);
      return obj;
    }
    function stringifyCookie(cookie, options) {
      const enc = options?.encode || encodeURIComponent;
      const cookieStrings = [];
      for (const name of Object.keys(cookie)) {
        const val = cookie[name];
        if (val === void 0)
          continue;
        if (!cookieNameRegExp.test(name)) {
          throw new TypeError(`cookie name is invalid: ${name}`);
        }
        const value = enc(val);
        if (!cookieValueRegExp.test(value)) {
          throw new TypeError(`cookie val is invalid: ${val}`);
        }
        cookieStrings.push(`${name}=${value}`);
      }
      return cookieStrings.join("; ");
    }
    function stringifySetCookie(_name, _val, _opts) {
      const cookie = typeof _name === "object" ? _name : { ..._opts, name: _name, value: String(_val) };
      const options = typeof _val === "object" ? _val : _opts;
      const enc = options?.encode || encodeURIComponent;
      if (!cookieNameRegExp.test(cookie.name)) {
        throw new TypeError(`argument name is invalid: ${cookie.name}`);
      }
      const value = cookie.value ? enc(cookie.value) : "";
      if (!cookieValueRegExp.test(value)) {
        throw new TypeError(`argument val is invalid: ${cookie.value}`);
      }
      let str = cookie.name + "=" + value;
      if (cookie.maxAge !== void 0) {
        if (!Number.isInteger(cookie.maxAge)) {
          throw new TypeError(`option maxAge is invalid: ${cookie.maxAge}`);
        }
        str += "; Max-Age=" + cookie.maxAge;
      }
      if (cookie.domain) {
        if (!domainValueRegExp.test(cookie.domain)) {
          throw new TypeError(`option domain is invalid: ${cookie.domain}`);
        }
        str += "; Domain=" + cookie.domain;
      }
      if (cookie.path) {
        if (!pathValueRegExp.test(cookie.path)) {
          throw new TypeError(`option path is invalid: ${cookie.path}`);
        }
        str += "; Path=" + cookie.path;
      }
      if (cookie.expires) {
        if (!isDate(cookie.expires) || !Number.isFinite(cookie.expires.valueOf())) {
          throw new TypeError(`option expires is invalid: ${cookie.expires}`);
        }
        str += "; Expires=" + cookie.expires.toUTCString();
      }
      if (cookie.httpOnly) {
        str += "; HttpOnly";
      }
      if (cookie.secure) {
        str += "; Secure";
      }
      if (cookie.partitioned) {
        str += "; Partitioned";
      }
      if (cookie.priority) {
        const priority = typeof cookie.priority === "string" ? cookie.priority.toLowerCase() : void 0;
        switch (priority) {
          case "low":
            str += "; Priority=Low";
            break;
          case "medium":
            str += "; Priority=Medium";
            break;
          case "high":
            str += "; Priority=High";
            break;
          default:
            throw new TypeError(`option priority is invalid: ${cookie.priority}`);
        }
      }
      if (cookie.sameSite) {
        const sameSite = typeof cookie.sameSite === "string" ? cookie.sameSite.toLowerCase() : cookie.sameSite;
        switch (sameSite) {
          case true:
          case "strict":
            str += "; SameSite=Strict";
            break;
          case "lax":
            str += "; SameSite=Lax";
            break;
          case "none":
            str += "; SameSite=None";
            break;
          default:
            throw new TypeError(`option sameSite is invalid: ${cookie.sameSite}`);
        }
      }
      return str;
    }
    function parseSetCookie(str, options) {
      const dec = options?.decode || decode;
      const len = str.length;
      const endIdx = endIndex(str, 0, len);
      const eqIdx = eqIndex(str, 0, endIdx);
      const setCookie = eqIdx === -1 ? { name: "", value: dec(valueSlice(str, 0, endIdx)) } : {
        name: valueSlice(str, 0, eqIdx),
        value: dec(valueSlice(str, eqIdx + 1, endIdx))
      };
      let index = endIdx + 1;
      while (index < len) {
        const endIdx2 = endIndex(str, index, len);
        const eqIdx2 = eqIndex(str, index, endIdx2);
        const attr = eqIdx2 === -1 ? valueSlice(str, index, endIdx2) : valueSlice(str, index, eqIdx2);
        const val = eqIdx2 === -1 ? void 0 : valueSlice(str, eqIdx2 + 1, endIdx2);
        switch (attr.toLowerCase()) {
          case "httponly":
            setCookie.httpOnly = true;
            break;
          case "secure":
            setCookie.secure = true;
            break;
          case "partitioned":
            setCookie.partitioned = true;
            break;
          case "domain":
            setCookie.domain = val;
            break;
          case "path":
            setCookie.path = val;
            break;
          case "max-age":
            if (val && maxAgeRegExp.test(val))
              setCookie.maxAge = Number(val);
            break;
          case "expires":
            if (!val)
              break;
            const date = new Date(val);
            if (Number.isFinite(date.valueOf()))
              setCookie.expires = date;
            break;
          case "priority":
            if (!val)
              break;
            const priority = val.toLowerCase();
            if (priority === "low" || priority === "medium" || priority === "high") {
              setCookie.priority = priority;
            }
            break;
          case "samesite":
            if (!val)
              break;
            const sameSite = val.toLowerCase();
            if (sameSite === "lax" || sameSite === "strict" || sameSite === "none") {
              setCookie.sameSite = sameSite;
            }
            break;
        }
        index = endIdx2 + 1;
      }
      return setCookie;
    }
    function endIndex(str, min, len) {
      const index = str.indexOf(";", min);
      return index === -1 ? len : index;
    }
    function eqIndex(str, min, max) {
      const index = str.indexOf("=", min);
      return index < max ? index : -1;
    }
    function valueSlice(str, min, max) {
      let start = min;
      let end = max;
      do {
        const code = str.charCodeAt(start);
        if (code !== 32 && code !== 9)
          break;
      } while (++start < end);
      while (end > start) {
        const code = str.charCodeAt(end - 1);
        if (code !== 32 && code !== 9)
          break;
        end--;
      }
      return str.slice(start, end);
    }
    function decode(str) {
      if (str.indexOf("%") === -1)
        return str;
      try {
        return decodeURIComponent(str);
      } catch (e) {
        return str;
      }
    }
    function isDate(val) {
      return __toString.call(val) === "[object Date]";
    }
  }
});

// node_modules/@opennextjs/aws/dist/overrides/converters/utils.js
function getQueryFromSearchParams(searchParams) {
  return getQueryFromIterator(searchParams.entries());
}
function parseCookies(cookieHeader) {
  return cookieHeader ? import_cookie.default.parse(cookieHeader) : {};
}
var import_cookie;
var init_utils = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/converters/utils.js"() {
    import_cookie = __toESM(require_dist(), 1);
    init_util();
  }
});

// node_modules/@opennextjs/aws/dist/overrides/converters/edge.js
var edge_exports = {};
__export(edge_exports, {
  default: () => edge_default
});
import { Buffer as Buffer2 } from "node:buffer";
var NULL_BODY_STATUSES, converter, edge_default;
var init_edge = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/converters/edge.js"() {
    init_util();
    init_utils();
    NULL_BODY_STATUSES = /* @__PURE__ */ new Set([101, 103, 204, 205, 304]);
    converter = {
      convertFrom: async (event) => {
        const url = new URL(event.url);
        const searchParams = url.searchParams;
        const query = getQueryFromSearchParams(searchParams);
        const headers = {};
        event.headers.forEach((value, key) => {
          headers[key] = value;
        });
        const rawPath = url.pathname;
        const method = event.method;
        const shouldHaveBody = method !== "GET" && method !== "HEAD";
        const body = shouldHaveBody ? Buffer2.from(await event.arrayBuffer()) : void 0;
        const cookies = parseCookies(event.headers.get("cookie"));
        return {
          type: "core",
          method,
          rawPath,
          url: event.url,
          body,
          headers,
          remoteAddress: event.headers.get("x-forwarded-for") ?? "::1",
          query,
          cookies
        };
      },
      convertTo: async (result) => {
        if ("internalEvent" in result) {
          const request = new Request(result.internalEvent.url, {
            body: result.internalEvent.body,
            method: result.internalEvent.method,
            headers: {
              ...result.internalEvent.headers,
              "x-forwarded-host": result.internalEvent.headers.host
            }
          });
          if (globalThis.__dangerous_ON_edge_converter_returns_request === true) {
            return request;
          }
          const cfCache = (result.isISR || result.internalEvent.rawPath.startsWith("/_next/image")) && process.env.DISABLE_CACHE !== "true" ? { cacheEverything: true } : {};
          return fetch(request, {
            // This is a hack to make sure that the response is cached by Cloudflare
            // See https://developers.cloudflare.com/workers/examples/cache-using-fetch/#caching-html-resources
            // @ts-expect-error - This is a Cloudflare specific option
            cf: cfCache
          });
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(result.headers)) {
          if (key === "set-cookie" && typeof value === "string") {
            const cookies = parseSetCookieHeader(value);
            for (const cookie of cookies) {
              headers.append(key, cookie);
            }
            continue;
          }
          if (Array.isArray(value)) {
            for (const v of value) {
              headers.append(key, v);
            }
          } else {
            headers.set(key, value);
          }
        }
        const body = NULL_BODY_STATUSES.has(result.statusCode) ? null : result.body;
        return new Response(body, {
          status: result.statusCode,
          headers
        });
      },
      name: "edge"
    };
    edge_default = converter;
  }
});

// node_modules/@opennextjs/aws/dist/overrides/wrappers/cloudflare-edge.js
var cloudflare_edge_exports = {};
__export(cloudflare_edge_exports, {
  default: () => cloudflare_edge_default
});
var cfPropNameMapping, handler, cloudflare_edge_default;
var init_cloudflare_edge = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/wrappers/cloudflare-edge.js"() {
    cfPropNameMapping = {
      // The city name is percent-encoded.
      // See https://github.com/vercel/vercel/blob/4cb6143/packages/functions/src/headers.ts#L94C19-L94C37
      city: [encodeURIComponent, "x-open-next-city"],
      country: "x-open-next-country",
      regionCode: "x-open-next-region",
      latitude: "x-open-next-latitude",
      longitude: "x-open-next-longitude"
    };
    handler = async (handler3, converter2) => async (request, env, ctx) => {
      globalThis.process = process;
      for (const [key, value] of Object.entries(env)) {
        if (typeof value === "string") {
          process.env[key] = value;
        }
      }
      const internalEvent = await converter2.convertFrom(request);
      const cfProperties = request.cf;
      for (const [propName, mapping] of Object.entries(cfPropNameMapping)) {
        const propValue = cfProperties?.[propName];
        if (propValue != null) {
          const [encode, headerName] = Array.isArray(mapping) ? mapping : [null, mapping];
          internalEvent.headers[headerName] = encode ? encode(propValue) : propValue;
        }
      }
      const response = await handler3(internalEvent, {
        waitUntil: ctx.waitUntil.bind(ctx)
      });
      const result = await converter2.convertTo(response);
      return result;
    };
    cloudflare_edge_default = {
      wrapper: handler,
      name: "cloudflare-edge",
      supportStreaming: true,
      edgeRuntime: true
    };
  }
});

// node_modules/@opennextjs/aws/dist/overrides/originResolver/pattern-env.js
var pattern_env_exports = {};
__export(pattern_env_exports, {
  default: () => pattern_env_default
});
function initializeOnce() {
  if (initialized)
    return;
  cachedOrigins = JSON.parse(process.env.OPEN_NEXT_ORIGIN ?? "{}");
  const functions = globalThis.openNextConfig.functions ?? {};
  for (const key in functions) {
    if (key !== "default") {
      const value = functions[key];
      const regexes = [];
      for (const pattern of value.patterns) {
        const regexPattern = `/${pattern.replace(/\*\*/g, "(.*)").replace(/\*/g, "([^/]*)").replace(/\//g, "\\/").replace(/\?/g, ".")}`;
        regexes.push(new RegExp(regexPattern));
      }
      cachedPatterns.push({
        key,
        patterns: value.patterns,
        regexes
      });
    }
  }
  initialized = true;
}
var cachedOrigins, cachedPatterns, initialized, envLoader, pattern_env_default;
var init_pattern_env = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/originResolver/pattern-env.js"() {
    init_logger();
    cachedPatterns = [];
    initialized = false;
    envLoader = {
      name: "env",
      resolve: async (_path) => {
        try {
          initializeOnce();
          for (const { key, patterns, regexes } of cachedPatterns) {
            for (const regex of regexes) {
              if (regex.test(_path)) {
                debug("Using origin", key, patterns);
                return cachedOrigins[key];
              }
            }
          }
          if (_path.startsWith("/_next/image") && cachedOrigins.imageOptimizer) {
            debug("Using origin", "imageOptimizer", _path);
            return cachedOrigins.imageOptimizer;
          }
          if (cachedOrigins.default) {
            debug("Using default origin", cachedOrigins.default, _path);
            return cachedOrigins.default;
          }
          return false;
        } catch (e) {
          error("Error while resolving origin", e);
          return false;
        }
      }
    };
    pattern_env_default = envLoader;
  }
});

// node_modules/@opennextjs/aws/dist/overrides/assetResolver/dummy.js
var dummy_exports = {};
__export(dummy_exports, {
  default: () => dummy_default
});
var resolver, dummy_default;
var init_dummy = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/assetResolver/dummy.js"() {
    resolver = {
      name: "dummy"
    };
    dummy_default = resolver;
  }
});

// node_modules/@opennextjs/aws/dist/utils/stream.js
import { ReadableStream as ReadableStream2 } from "node:stream/web";
function toReadableStream(value, isBase64) {
  return new ReadableStream2({
    pull(controller) {
      controller.enqueue(Buffer.from(value, isBase64 ? "base64" : "utf8"));
      controller.close();
    }
  }, { highWaterMark: 0 });
}
function emptyReadableStream() {
  if (process.env.OPEN_NEXT_FORCE_NON_EMPTY_RESPONSE === "true") {
    return new ReadableStream2({
      pull(controller) {
        maybeSomethingBuffer ??= Buffer.from("SOMETHING");
        controller.enqueue(maybeSomethingBuffer);
        controller.close();
      }
    }, { highWaterMark: 0 });
  }
  return new ReadableStream2({
    start(controller) {
      controller.close();
    }
  });
}
var maybeSomethingBuffer;
var init_stream = __esm({
  "node_modules/@opennextjs/aws/dist/utils/stream.js"() {
  }
});

// node_modules/@opennextjs/aws/dist/overrides/proxyExternalRequest/fetch.js
var fetch_exports = {};
__export(fetch_exports, {
  default: () => fetch_default
});
var fetchProxy, fetch_default;
var init_fetch = __esm({
  "node_modules/@opennextjs/aws/dist/overrides/proxyExternalRequest/fetch.js"() {
    init_stream();
    fetchProxy = {
      name: "fetch-proxy",
      // @ts-ignore
      proxy: async (internalEvent) => {
        const { url, headers: eventHeaders, method, body } = internalEvent;
        const headers = Object.fromEntries(Object.entries(eventHeaders).filter(([key]) => !["cf-connecting-ip", "x-forwarded-host"].includes(key.toLowerCase())));
        if (eventHeaders.host) {
          headers["x-forwarded-host"] = eventHeaders.host;
        }
        const response = await fetch(url, {
          method,
          headers,
          body
        });
        const responseHeaders = {};
        response.headers.forEach((value, key) => {
          const cur = responseHeaders[key];
          if (cur === void 0) {
            responseHeaders[key] = value;
          } else if (Array.isArray(cur)) {
            cur.push(value);
          } else {
            responseHeaders[key] = [cur, value];
          }
        });
        return {
          type: "core",
          headers: responseHeaders,
          statusCode: response.status,
          isBase64Encoded: true,
          body: response.body ?? emptyReadableStream()
        };
      }
    };
    fetch_default = fetchProxy;
  }
});

// .next/server/edge/chunks/node_modules_next_dist_esm_build_templates_edge-wrapper_0_kjzx3beo6lz.js
var require_node_modules_next_dist_esm_build_templates_edge_wrapper_0_kjzx3beo6lz = __commonJS({
  ".next/server/edge/chunks/node_modules_next_dist_esm_build_templates_edge-wrapper_0_kjzx3beo6lz.js"() {
    "use strict";
    (globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push(["chunks/node_modules_next_dist_esm_build_templates_edge-wrapper_0_kjzx3beo6lz.js", 35825, (a, b, c) => {
      self._ENTRIES ||= {};
      let d = Promise.resolve().then(() => a.i(58217));
      d.catch(() => {
      }), self._ENTRIES.middleware_middleware = new Proxy(d, { get(a2, b2) {
        if ("then" === b2) return (b3, c3) => a2.then(b3, c3);
        let c2 = (...c3) => a2.then((a3) => (0, a3[b2])(...c3));
        return c2.then = (c3, d2) => a2.then((a3) => a3[b2]).then(c3, d2), c2;
      } });
    }]);
  }
});

// node-built-in-modules:node:async_hooks
var node_async_hooks_exports = {};
import * as node_async_hooks_star from "node:async_hooks";
var init_node_async_hooks = __esm({
  "node-built-in-modules:node:async_hooks"() {
    __reExport(node_async_hooks_exports, node_async_hooks_star);
  }
});

// node-built-in-modules:node:buffer
var node_buffer_exports = {};
import * as node_buffer_star from "node:buffer";
var init_node_buffer = __esm({
  "node-built-in-modules:node:buffer"() {
    __reExport(node_buffer_exports, node_buffer_star);
  }
});

// .next/server/edge/chunks/[root-of-the-server]__1fxobst3qjepb._.js
var require_root_of_the_server_1fxobst3qjepb = __commonJS({
  ".next/server/edge/chunks/[root-of-the-server]__1fxobst3qjepb._.js"() {
    "use strict";
    (globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push(["chunks/[root-of-the-server]__1fxobst3qjepb._.js", (() => {
      "use strict";
      return [28042, (a, b, c) => {
        var d = Object.defineProperty, e = Object.getOwnPropertyDescriptor, f = Object.getOwnPropertyNames, g = Object.prototype.hasOwnProperty, h = {}, i = { RequestCookies: () => p, ResponseCookies: () => q, parseCookie: () => l, parseSetCookie: () => m, stringifyCookie: () => k };
        for (var j in i) d(h, j, { get: i[j], enumerable: true });
        function k(a2) {
          var b2;
          let c2 = ["path" in a2 && a2.path && `Path=${a2.path}`, "expires" in a2 && (a2.expires || 0 === a2.expires) && `Expires=${("number" == typeof a2.expires ? new Date(a2.expires) : a2.expires).toUTCString()}`, "maxAge" in a2 && "number" == typeof a2.maxAge && `Max-Age=${a2.maxAge}`, "domain" in a2 && a2.domain && `Domain=${a2.domain}`, "secure" in a2 && a2.secure && "Secure", "httpOnly" in a2 && a2.httpOnly && "HttpOnly", "sameSite" in a2 && a2.sameSite && `SameSite=${a2.sameSite}`, "partitioned" in a2 && a2.partitioned && "Partitioned", "priority" in a2 && a2.priority && `Priority=${a2.priority}`].filter(Boolean), d2 = `${a2.name}=${encodeURIComponent(null != (b2 = a2.value) ? b2 : "")}`;
          return 0 === c2.length ? d2 : `${d2}; ${c2.join("; ")}`;
        }
        function l(a2) {
          let b2 = /* @__PURE__ */ new Map();
          for (let c2 of a2.split(/; */)) {
            if (!c2) continue;
            let a3 = c2.indexOf("=");
            if (-1 === a3) {
              b2.set(c2, "true");
              continue;
            }
            let [d2, e2] = [c2.slice(0, a3), c2.slice(a3 + 1)];
            try {
              b2.set(d2, decodeURIComponent(null != e2 ? e2 : "true"));
            } catch {
            }
          }
          return b2;
        }
        function m(a2) {
          if (!a2) return;
          let [[b2, c2], ...d2] = l(a2), { domain: e2, expires: f2, httponly: g2, maxage: h2, path: i2, samesite: j2, secure: k2, partitioned: m2, priority: p2 } = Object.fromEntries(d2.map(([a3, b3]) => [a3.toLowerCase().replace(/-/g, ""), b3]));
          {
            var q2, r, s = { name: b2, value: decodeURIComponent(c2), domain: e2, ...f2 && { expires: new Date(f2) }, ...g2 && { httpOnly: true }, ..."string" == typeof h2 && { maxAge: Number(h2) }, path: i2, ...j2 && { sameSite: n.includes(q2 = (q2 = j2).toLowerCase()) ? q2 : void 0 }, ...k2 && { secure: true }, ...p2 && { priority: o.includes(r = (r = p2).toLowerCase()) ? r : void 0 }, ...m2 && { partitioned: true } };
            let a3 = {};
            for (let b3 in s) s[b3] && (a3[b3] = s[b3]);
            return a3;
          }
        }
        b.exports = ((a2, b2, c2) => {
          if (b2 && "object" == typeof b2 || "function" == typeof b2) for (let h2 of f(b2)) g.call(a2, h2) || void 0 === h2 || d(a2, h2, { get: () => b2[h2], enumerable: !(c2 = e(b2, h2)) || c2.enumerable });
          return a2;
        })(d({}, "__esModule", { value: true }), h);
        var n = ["strict", "lax", "none"], o = ["low", "medium", "high"], p = class {
          constructor(a2) {
            this._parsed = /* @__PURE__ */ new Map(), this._headers = a2;
            let b2 = a2.get("cookie");
            if (b2) for (let [a3, c2] of l(b2)) this._parsed.set(a3, { name: a3, value: c2 });
          }
          [Symbol.iterator]() {
            return this._parsed[Symbol.iterator]();
          }
          get size() {
            return this._parsed.size;
          }
          get(...a2) {
            let b2 = "string" == typeof a2[0] ? a2[0] : a2[0].name;
            return this._parsed.get(b2);
          }
          getAll(...a2) {
            var b2;
            let c2 = Array.from(this._parsed);
            if (!a2.length) return c2.map(([a3, b3]) => b3);
            let d2 = "string" == typeof a2[0] ? a2[0] : null == (b2 = a2[0]) ? void 0 : b2.name;
            return c2.filter(([a3]) => a3 === d2).map(([a3, b3]) => b3);
          }
          has(a2) {
            return this._parsed.has(a2);
          }
          set(...a2) {
            let [b2, c2] = 1 === a2.length ? [a2[0].name, a2[0].value] : a2, d2 = this._parsed;
            return d2.set(b2, { name: b2, value: c2 }), this._headers.set("cookie", Array.from(d2).map(([a3, b3]) => k(b3)).join("; ")), this;
          }
          delete(a2) {
            let b2 = this._parsed, c2 = Array.isArray(a2) ? a2.map((a3) => b2.delete(a3)) : b2.delete(a2);
            return this._headers.set("cookie", Array.from(b2).map(([a3, b3]) => k(b3)).join("; ")), c2;
          }
          clear() {
            return this.delete(Array.from(this._parsed.keys())), this;
          }
          [/* @__PURE__ */ Symbol.for("edge-runtime.inspect.custom")]() {
            return `RequestCookies ${JSON.stringify(Object.fromEntries(this._parsed))}`;
          }
          toString() {
            return [...this._parsed.values()].map((a2) => `${a2.name}=${encodeURIComponent(a2.value)}`).join("; ");
          }
        }, q = class {
          constructor(a2) {
            var b2, c2, d2;
            this._parsed = /* @__PURE__ */ new Map(), this._headers = a2;
            let e2 = null != (d2 = null != (c2 = null == (b2 = a2.getSetCookie) ? void 0 : b2.call(a2)) ? c2 : a2.get("set-cookie")) ? d2 : [];
            for (let a3 of Array.isArray(e2) ? e2 : (function(a4) {
              if (!a4) return [];
              var b3, c3, d3, e3, f2, g2 = [], h2 = 0;
              function i2() {
                for (; h2 < a4.length && /\s/.test(a4.charAt(h2)); ) h2 += 1;
                return h2 < a4.length;
              }
              for (; h2 < a4.length; ) {
                for (b3 = h2, f2 = false; i2(); ) if ("," === (c3 = a4.charAt(h2))) {
                  for (d3 = h2, h2 += 1, i2(), e3 = h2; h2 < a4.length && "=" !== (c3 = a4.charAt(h2)) && ";" !== c3 && "," !== c3; ) h2 += 1;
                  h2 < a4.length && "=" === a4.charAt(h2) ? (f2 = true, h2 = e3, g2.push(a4.substring(b3, d3)), b3 = h2) : h2 = d3 + 1;
                } else h2 += 1;
                (!f2 || h2 >= a4.length) && g2.push(a4.substring(b3, a4.length));
              }
              return g2;
            })(e2)) {
              let b3 = m(a3);
              b3 && this._parsed.set(b3.name, b3);
            }
          }
          get(...a2) {
            let b2 = "string" == typeof a2[0] ? a2[0] : a2[0].name;
            return this._parsed.get(b2);
          }
          getAll(...a2) {
            var b2;
            let c2 = Array.from(this._parsed.values());
            if (!a2.length) return c2;
            let d2 = "string" == typeof a2[0] ? a2[0] : null == (b2 = a2[0]) ? void 0 : b2.name;
            return c2.filter((a3) => a3.name === d2);
          }
          has(a2) {
            return this._parsed.has(a2);
          }
          set(...a2) {
            let [b2, c2, d2] = 1 === a2.length ? [a2[0].name, a2[0].value, a2[0]] : a2, e2 = this._parsed;
            return e2.set(b2, (function(a3 = { name: "", value: "" }) {
              return "number" == typeof a3.expires && (a3.expires = new Date(a3.expires)), a3.maxAge && (a3.expires = new Date(Date.now() + 1e3 * a3.maxAge)), (null === a3.path || void 0 === a3.path) && (a3.path = "/"), a3;
            })({ name: b2, value: c2, ...d2 })), (function(a3, b3) {
              for (let [, c3] of (b3.delete("set-cookie"), a3)) {
                let a4 = k(c3);
                b3.append("set-cookie", a4);
              }
            })(e2, this._headers), this;
          }
          delete(...a2) {
            let [b2, c2] = "string" == typeof a2[0] ? [a2[0]] : [a2[0].name, a2[0]];
            return this.set({ ...c2, name: b2, value: "", expires: /* @__PURE__ */ new Date(0) });
          }
          [/* @__PURE__ */ Symbol.for("edge-runtime.inspect.custom")]() {
            return `ResponseCookies ${JSON.stringify(Object.fromEntries(this._parsed))}`;
          }
          toString() {
            return [...this._parsed.values()].map(k).join("; ");
          }
        };
      }, 58217, (a) => {
        let b, c, d;
        async function e() {
          return "_ENTRIES" in globalThis && _ENTRIES.middleware_instrumentation && await _ENTRIES.middleware_instrumentation;
        }
        a.i(74398);
        let f = null, g = null;
        function h() {
          return g || (g = (async function() {
            if ("phase-production-build" === process.env.NEXT_PHASE) return;
            f || (f = e());
            let a10 = await f;
            if (null == a10 ? void 0 : a10.register) try {
              await a10.register();
            } catch (a11) {
              throw a11.message = `An error occurred while loading instrumentation hook: ${a11.message}`, a11;
            }
          })()), g;
        }
        function i(a10) {
          return `The edge runtime does not support Node.js '${a10}' module.
Learn More: https://nextjs.org/docs/messages/node-module-in-edge-runtime`;
        }
        process !== a.g.process && (process.env = a.g.process.env, a.g.process = process);
        try {
          Object.defineProperty(globalThis, "__import_unsupported", { value: function(a10) {
            let b10 = new Proxy(function() {
            }, { get(b11, c2) {
              if ("then" === c2) return {};
              throw Error(i(a10));
            }, construct() {
              throw Error(i(a10));
            }, apply(c2, d2, e2) {
              if ("function" == typeof e2[0]) return e2[0](b10);
              throw Error(i(a10));
            } });
            return new Proxy({}, { get: () => b10 });
          }, enumerable: false, configurable: false });
        } catch {
        }
        h();
        class j extends Error {
          constructor({ page: a10 }) {
            super(`The middleware "${a10}" accepts an async API directly with the form:
  
  export function middleware(request, event) {
    return NextResponse.redirect('/new-location')
  }
  
  Read more: https://nextjs.org/docs/messages/middleware-new-signature
  `);
          }
        }
        class k extends Error {
          constructor() {
            super("The request.page has been deprecated in favour of `URLPattern`.\n  Read more: https://nextjs.org/docs/messages/middleware-request-page\n  ");
          }
        }
        class l extends Error {
          constructor() {
            super("The request.ua has been removed in favour of `userAgent` function.\n  Read more: https://nextjs.org/docs/messages/middleware-parse-user-agent\n  ");
          }
        }
        let m = "x-prerender-revalidate", n = "x-prerender-revalidate-if-generated", o = ".segments", p = ".segment.rsc", q = ".rsc", r = ".json", s = ".meta", t = /* @__PURE__ */ new Set(["traceparent", "tracestate"]), u = "x-next-cache-tags", v = "x-next-revalidated-tags", w = "_N_T_", x = { shared: "shared", reactServerComponents: "rsc", serverSideRendering: "ssr", actionBrowser: "action-browser", apiNode: "api-node", apiEdge: "api-edge", middleware: "middleware", instrument: "instrument", edgeAsset: "edge-asset", appPagesBrowser: "app-pages-browser", pagesDirBrowser: "pages-dir-browser", pagesDirEdge: "pages-dir-edge", pagesDirNode: "pages-dir-node" };
        function y(a10) {
          var b10, c2, d2, e2, f2, g2 = [], h2 = 0;
          function i2() {
            for (; h2 < a10.length && /\s/.test(a10.charAt(h2)); ) h2 += 1;
            return h2 < a10.length;
          }
          for (; h2 < a10.length; ) {
            for (b10 = h2, f2 = false; i2(); ) if ("," === (c2 = a10.charAt(h2))) {
              for (d2 = h2, h2 += 1, i2(), e2 = h2; h2 < a10.length && "=" !== (c2 = a10.charAt(h2)) && ";" !== c2 && "," !== c2; ) h2 += 1;
              h2 < a10.length && "=" === a10.charAt(h2) ? (f2 = true, h2 = e2, g2.push(a10.substring(b10, d2)), b10 = h2) : h2 = d2 + 1;
            } else h2 += 1;
            (!f2 || h2 >= a10.length) && g2.push(a10.substring(b10, a10.length));
          }
          return g2;
        }
        function z(a10) {
          let b10 = {}, c2 = [];
          if (a10) for (let [d2, e2] of a10.entries()) "set-cookie" === d2.toLowerCase() ? (c2.push(...y(e2)), b10[d2] = 1 === c2.length ? c2[0] : c2) : b10[d2] = e2;
          return b10;
        }
        function A(a10) {
          try {
            return String(new URL(String(a10)));
          } catch (b10) {
            throw Error(`URL is malformed "${String(a10)}". Please use only absolute URLs - https://nextjs.org/docs/messages/middleware-relative-urls`, { cause: b10 });
          }
        }
        ({ ...x, GROUP: { builtinReact: [x.reactServerComponents, x.actionBrowser], serverOnly: [x.reactServerComponents, x.actionBrowser, x.instrument, x.middleware], neutralTarget: [x.apiNode, x.apiEdge], clientOnly: [x.serverSideRendering, x.appPagesBrowser], bundled: [x.reactServerComponents, x.actionBrowser, x.serverSideRendering, x.appPagesBrowser, x.shared, x.instrument, x.middleware], appPages: [x.reactServerComponents, x.serverSideRendering, x.appPagesBrowser, x.actionBrowser] } });
        let B = /* @__PURE__ */ Symbol("response"), C = /* @__PURE__ */ Symbol("passThrough"), D = /* @__PURE__ */ Symbol("waitUntil");
        class E {
          constructor(a10, b10) {
            this[C] = false, this[D] = b10 ? { kind: "external", function: b10 } : { kind: "internal", promises: [] };
          }
          respondWith(a10) {
            this[B] || (this[B] = Promise.resolve(a10));
          }
          passThroughOnException() {
            this[C] = true;
          }
          waitUntil(a10) {
            if ("external" === this[D].kind) return (0, this[D].function)(a10);
            this[D].promises.push(a10);
          }
        }
        class F extends E {
          constructor(a10) {
            var b10;
            super(a10.request, null == (b10 = a10.context) ? void 0 : b10.waitUntil), this.sourcePage = a10.page;
          }
          get request() {
            throw new j({ page: this.sourcePage });
          }
          respondWith() {
            throw new j({ page: this.sourcePage });
          }
        }
        function G(a10) {
          return 47 === a10.charCodeAt(a10.length - 1) && a10.length > 1 ? a10.slice(0, -1) : a10;
        }
        function H(a10) {
          let b10 = a10.indexOf("#"), c2 = a10.indexOf("?"), d2 = c2 > -1 && (b10 < 0 || c2 < b10);
          return d2 || b10 > -1 ? { pathname: a10.substring(0, d2 ? c2 : b10), query: d2 ? a10.substring(c2, b10 > -1 ? b10 : void 0) : "", hash: b10 > -1 ? a10.slice(b10) : "" } : { pathname: a10, query: "", hash: "" };
        }
        function I(a10, b10) {
          if (!a10.startsWith("/") || !b10) return a10;
          let { pathname: c2, query: d2, hash: e2 } = H(a10);
          return `${b10}${c2}${d2}${e2}`;
        }
        function J(a10, b10) {
          if (!a10.startsWith("/") || !b10) return a10;
          let { pathname: c2, query: d2, hash: e2 } = H(a10);
          return `${c2}${b10}${d2}${e2}`;
        }
        function K(a10, b10) {
          if ("string" != typeof a10) return false;
          let { pathname: c2 } = H(a10);
          return c2 === b10 || c2.startsWith(b10 + "/");
        }
        let L = /* @__PURE__ */ new WeakMap();
        function M(a10, b10) {
          let c2;
          if (!b10) return { pathname: a10 };
          let d2 = L.get(b10);
          d2 || (d2 = b10.map((a11) => a11.toLowerCase()), L.set(b10, d2));
          let e2 = a10.split("/", 2);
          if (!e2[1]) return { pathname: a10 };
          let f2 = e2[1].toLowerCase(), g2 = d2.indexOf(f2);
          return g2 < 0 ? { pathname: a10 } : (c2 = b10[g2], { pathname: a10 = a10.slice(c2.length + 1) || "/", detectedLocale: c2 });
        }
        function N(a10, b10) {
          let { basePath: c2, i18n: d2, trailingSlash: e2 } = b10.nextConfig ?? {}, f2 = { pathname: a10, trailingSlash: "/" !== a10 ? a10.endsWith("/") : e2 };
          c2 && K(f2.pathname, c2) && (f2.pathname = (function(a11, b11) {
            if (!K(a11, b11)) return a11;
            let c3 = a11.slice(b11.length);
            return c3.startsWith("/") ? c3 : `/${c3}`;
          })(f2.pathname, c2), f2.basePath = c2);
          let g2 = f2.pathname;
          if (f2.pathname.startsWith("/_next/data/") && f2.pathname.endsWith(".json")) {
            let a11 = f2.pathname.replace(/^\/_next\/data\//, "").replace(/\.json$/, "").split("/");
            f2.buildId = a11[0], g2 = "index" !== a11[1] ? `/${a11.slice(1).join("/")}` : "/", true === b10.parseData && (f2.pathname = g2);
          }
          if (d2) {
            let a11 = b10.i18nProvider ? b10.i18nProvider.analyze(f2.pathname) : M(f2.pathname, d2.locales);
            f2.locale = a11.detectedLocale, f2.pathname = a11.pathname ?? f2.pathname, !a11.detectedLocale && f2.buildId && (a11 = b10.i18nProvider ? b10.i18nProvider.analyze(g2) : M(g2, d2.locales)).detectedLocale && (f2.locale = a11.detectedLocale);
          }
          return f2;
        }
        let O = /^(?:127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}|\[::1\]|localhost)$/;
        function P(a10, b10) {
          let c2 = new URL(String(a10), b10 && String(b10));
          return O.test(c2.hostname) && (c2.hostname = "localhost"), c2;
        }
        let Q = /* @__PURE__ */ Symbol("NextURLInternal");
        class R {
          constructor(a10, b10, c2) {
            let d2, e2;
            "object" == typeof b10 && "pathname" in b10 || "string" == typeof b10 ? (d2 = b10, e2 = c2 || {}) : e2 = c2 || b10 || {}, this[Q] = { url: P(a10, d2 ?? e2.base), options: e2, basePath: "" }, this.analyze();
          }
          analyze() {
            var a10, b10, c2, d2, e2;
            let f2 = N(this[Q].url.pathname, { nextConfig: this[Q].options.nextConfig, parseData: true, i18nProvider: this[Q].options.i18nProvider }), g2 = (function(a11, b11) {
              let c3;
              if (b11?.host && !Array.isArray(b11.host)) c3 = b11.host.toString().split(":", 1)[0];
              else {
                if (!a11.hostname) return;
                c3 = a11.hostname;
              }
              return c3.toLowerCase();
            })(this[Q].url, this[Q].options.headers);
            this[Q].domainLocale = this[Q].options.i18nProvider ? this[Q].options.i18nProvider.detectDomainLocale(g2) : (function(a11, b11, c3) {
              if (a11) {
                for (let d3 of (c3 && (c3 = c3.toLowerCase()), a11)) if (b11 === d3.domain?.split(":", 1)[0].toLowerCase() || c3 === d3.defaultLocale.toLowerCase() || d3.locales?.some((a12) => a12.toLowerCase() === c3)) return d3;
              }
            })(null == (b10 = this[Q].options.nextConfig) || null == (a10 = b10.i18n) ? void 0 : a10.domains, g2);
            let h2 = (null == (c2 = this[Q].domainLocale) ? void 0 : c2.defaultLocale) || (null == (e2 = this[Q].options.nextConfig) || null == (d2 = e2.i18n) ? void 0 : d2.defaultLocale);
            this[Q].url.pathname = f2.pathname, this[Q].defaultLocale = h2, this[Q].basePath = f2.basePath ?? "", this[Q].buildId = f2.buildId, this[Q].locale = f2.locale ?? h2, this[Q].trailingSlash = f2.trailingSlash;
          }
          formatPathname() {
            var a10;
            let b10;
            return b10 = (function(a11, b11, c2, d2) {
              if (!b11 || b11 === c2) return a11;
              let e2 = a11.toLowerCase();
              return !d2 && (K(e2, "/api") || K(e2, `/${b11.toLowerCase()}`)) ? a11 : I(a11, `/${b11}`);
            })((a10 = { basePath: this[Q].basePath, buildId: this[Q].buildId, defaultLocale: this[Q].options.forceLocale ? void 0 : this[Q].defaultLocale, locale: this[Q].locale, pathname: this[Q].url.pathname, trailingSlash: this[Q].trailingSlash }).pathname, a10.locale, a10.buildId ? void 0 : a10.defaultLocale, a10.ignorePrefix), (a10.buildId || !a10.trailingSlash) && (b10 = G(b10)), a10.buildId && (b10 = J(I(b10, `/_next/data/${a10.buildId}`), "/" === a10.pathname ? "index.json" : ".json")), b10 = I(b10, a10.basePath), !a10.buildId && a10.trailingSlash ? b10.endsWith("/") ? b10 : J(b10, "/") : G(b10);
          }
          formatSearch() {
            return this[Q].url.search;
          }
          get buildId() {
            return this[Q].buildId;
          }
          set buildId(a10) {
            this[Q].buildId = a10;
          }
          get locale() {
            return this[Q].locale ?? "";
          }
          set locale(a10) {
            var b10, c2;
            if (!this[Q].locale || !(null == (c2 = this[Q].options.nextConfig) || null == (b10 = c2.i18n) ? void 0 : b10.locales.includes(a10))) throw TypeError(`The NextURL configuration includes no locale "${a10}"`);
            this[Q].locale = a10;
          }
          get defaultLocale() {
            return this[Q].defaultLocale;
          }
          get domainLocale() {
            return this[Q].domainLocale;
          }
          get searchParams() {
            return this[Q].url.searchParams;
          }
          get host() {
            return this[Q].url.host;
          }
          set host(a10) {
            this[Q].url.host = a10;
          }
          get hostname() {
            return this[Q].url.hostname;
          }
          set hostname(a10) {
            this[Q].url.hostname = a10;
          }
          get port() {
            return this[Q].url.port;
          }
          set port(a10) {
            this[Q].url.port = a10;
          }
          get protocol() {
            return this[Q].url.protocol;
          }
          set protocol(a10) {
            this[Q].url.protocol = a10;
          }
          get href() {
            let a10 = this.formatPathname(), b10 = this.formatSearch();
            return `${this.protocol}//${this.host}${a10}${b10}${this.hash}`;
          }
          set href(a10) {
            this[Q].url = P(a10), this.analyze();
          }
          get origin() {
            return this[Q].url.origin;
          }
          get pathname() {
            return this[Q].url.pathname;
          }
          set pathname(a10) {
            this[Q].url.pathname = a10;
          }
          get hash() {
            return this[Q].url.hash;
          }
          set hash(a10) {
            this[Q].url.hash = a10;
          }
          get search() {
            return this[Q].url.search;
          }
          set search(a10) {
            this[Q].url.search = a10;
          }
          get password() {
            return this[Q].url.password;
          }
          set password(a10) {
            this[Q].url.password = a10;
          }
          get username() {
            return this[Q].url.username;
          }
          set username(a10) {
            this[Q].url.username = a10;
          }
          get basePath() {
            return this[Q].basePath;
          }
          set basePath(a10) {
            this[Q].basePath = a10.startsWith("/") ? a10 : `/${a10}`;
          }
          toString() {
            return this.href;
          }
          toJSON() {
            return this.href;
          }
          [/* @__PURE__ */ Symbol.for("edge-runtime.inspect.custom")]() {
            return { href: this.href, origin: this.origin, protocol: this.protocol, username: this.username, password: this.password, host: this.host, hostname: this.hostname, port: this.port, pathname: this.pathname, search: this.search, searchParams: this.searchParams, hash: this.hash };
          }
          clone() {
            return new R(String(this), this[Q].options);
          }
        }
        var S, T, U, V, W, X, Y, Z, $, _, aa, ab, ac, ad, ae, af, ag, ah, ai, aj, ak, al, am = a.i(28042);
        let an = /* @__PURE__ */ Symbol("internal request");
        class ao extends Request {
          constructor(a10, b10 = {}) {
            let c2 = "string" != typeof a10 && "url" in a10 ? a10.url : String(a10);
            A(c2), a10 instanceof Request ? super(a10, b10) : super(c2, b10);
            let d2 = new R(c2, { headers: z(this.headers), nextConfig: b10.nextConfig });
            this[an] = { cookies: new am.RequestCookies(this.headers), nextUrl: d2, url: d2.toString() };
          }
          [/* @__PURE__ */ Symbol.for("edge-runtime.inspect.custom")]() {
            return { cookies: this.cookies, nextUrl: this.nextUrl, url: this.url, bodyUsed: this.bodyUsed, cache: this.cache, credentials: this.credentials, destination: this.destination, headers: Object.fromEntries(this.headers), integrity: this.integrity, keepalive: this.keepalive, method: this.method, mode: this.mode, redirect: this.redirect, referrer: this.referrer, referrerPolicy: this.referrerPolicy, signal: this.signal };
          }
          get cookies() {
            return this[an].cookies;
          }
          get nextUrl() {
            return this[an].nextUrl;
          }
          get page() {
            throw new k();
          }
          get ua() {
            throw new l();
          }
          get url() {
            return this[an].url;
          }
        }
        class ap {
          static get(a10, b10, c2) {
            let d2 = Reflect.get(a10, b10, c2);
            return "function" == typeof d2 ? d2.bind(a10) : d2;
          }
          static set(a10, b10, c2, d2) {
            return Reflect.set(a10, b10, c2, d2);
          }
          static has(a10, b10) {
            return Reflect.has(a10, b10);
          }
          static deleteProperty(a10, b10) {
            return Reflect.deleteProperty(a10, b10);
          }
        }
        let aq = /* @__PURE__ */ Symbol("internal response"), ar = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
        function as(a10, b10) {
          var c2;
          if (null == a10 || null == (c2 = a10.request) ? void 0 : c2.headers) {
            if (!(a10.request.headers instanceof Headers)) throw Error("request.headers must be an instance of Headers");
            let c3 = [];
            for (let [d2, e2] of a10.request.headers) b10.set("x-middleware-request-" + d2, e2), c3.push(d2);
            b10.set("x-middleware-override-headers", c3.join(","));
          }
        }
        class at extends Response {
          constructor(a10, b10 = {}) {
            super(a10, b10);
            let c2 = this.headers, d2 = new Proxy(new am.ResponseCookies(c2), { get(a11, d3, e2) {
              switch (d3) {
                case "delete":
                case "set":
                  return (...e3) => {
                    let f2 = Reflect.apply(a11[d3], a11, e3), g2 = new Headers(c2);
                    return f2 instanceof am.ResponseCookies && c2.set("x-middleware-set-cookie", f2.getAll().map((a12) => (0, am.stringifyCookie)(a12)).join(",")), as(b10, g2), f2;
                  };
                default:
                  return ap.get(a11, d3, e2);
              }
            } });
            this[aq] = { cookies: d2, url: b10.url ? new R(b10.url, { headers: z(c2), nextConfig: b10.nextConfig }) : void 0 };
          }
          [/* @__PURE__ */ Symbol.for("edge-runtime.inspect.custom")]() {
            return { cookies: this.cookies, url: this.url, body: this.body, bodyUsed: this.bodyUsed, headers: Object.fromEntries(this.headers), ok: this.ok, redirected: this.redirected, status: this.status, statusText: this.statusText, type: this.type };
          }
          get cookies() {
            return this[aq].cookies;
          }
          static json(a10, b10) {
            let c2 = Response.json(a10, b10);
            return new at(c2.body, c2);
          }
          static redirect(a10, b10) {
            let c2 = "number" == typeof b10 ? b10 : (null == b10 ? void 0 : b10.status) ?? 307;
            if (!ar.has(c2)) throw RangeError('Failed to execute "redirect" on "response": Invalid status code');
            let d2 = "object" == typeof b10 ? b10 : {}, e2 = new Headers(null == d2 ? void 0 : d2.headers);
            return e2.set("Location", A(a10)), new at(null, { ...d2, headers: e2, status: c2 });
          }
          static rewrite(a10, b10) {
            let c2 = new Headers(null == b10 ? void 0 : b10.headers);
            return c2.set("x-middleware-rewrite", A(a10)), as(b10, c2), new at(null, { ...b10, headers: c2 });
          }
          static next(a10) {
            let b10 = new Headers(null == a10 ? void 0 : a10.headers);
            return b10.set("x-middleware-next", "1"), as(a10, b10), new at(null, { ...a10, headers: b10 });
          }
        }
        function au(a10, b10) {
          let c2 = "string" == typeof b10 ? new URL(b10) : b10, d2 = new URL(a10, b10), e2 = d2.origin === c2.origin;
          return { url: e2 ? d2.toString().slice(c2.origin.length) : d2.toString(), isRelative: e2 };
        }
        let av = "next-router-prefetch", aw = ["rsc", "next-router-state-tree", av, "next-hmr-refresh", "next-router-segment-prefetch"], ax = "_rsc";
        function ay(a10) {
          return a10.startsWith("/") ? a10 : `/${a10}`;
        }
        function az(a10) {
          return ay(a10.split("/").reduce((a11, b10, c2, d2) => b10 ? "(" === b10[0] && b10.endsWith(")") || "@" === b10[0] || ("page" === b10 || "route" === b10) && c2 === d2.length - 1 ? a11 : `${a11}/${b10}` : a11, ""));
        }
        class aA extends Error {
          constructor() {
            super("Headers cannot be modified. Read more: https://nextjs.org/docs/app/api-reference/functions/headers");
          }
          static callable() {
            throw new aA();
          }
        }
        class aB extends Headers {
          constructor(a10) {
            super(), this.headers = new Proxy(a10, { get(b10, c2, d2) {
              if ("symbol" == typeof c2) return ap.get(b10, c2, d2);
              let e2 = c2.toLowerCase(), f2 = Object.keys(a10).find((a11) => a11.toLowerCase() === e2);
              if (void 0 !== f2) return ap.get(b10, f2, d2);
            }, set(b10, c2, d2, e2) {
              if ("symbol" == typeof c2) return ap.set(b10, c2, d2, e2);
              let f2 = c2.toLowerCase(), g2 = Object.keys(a10).find((a11) => a11.toLowerCase() === f2);
              return ap.set(b10, g2 ?? c2, d2, e2);
            }, has(b10, c2) {
              if ("symbol" == typeof c2) return ap.has(b10, c2);
              let d2 = c2.toLowerCase(), e2 = Object.keys(a10).find((a11) => a11.toLowerCase() === d2);
              return void 0 !== e2 && ap.has(b10, e2);
            }, deleteProperty(b10, c2) {
              if ("symbol" == typeof c2) return ap.deleteProperty(b10, c2);
              let d2 = c2.toLowerCase(), e2 = Object.keys(a10).find((a11) => a11.toLowerCase() === d2);
              return void 0 === e2 || ap.deleteProperty(b10, e2);
            } });
          }
          static seal(a10, b10) {
            let c2, d2 = b10 && b10.size > 0 ? (a11) => b10.has(a11.toLowerCase()) : null, e2 = new Proxy(a10, { get(a11, b11, d3) {
              switch (b11) {
                case "append":
                case "delete":
                case "set":
                  return aA.callable;
                case Symbol.iterator:
                  return c2[Symbol.iterator];
                case "get":
                case "has":
                case "getSetCookie":
                case "keys":
                case "values":
                case "entries":
                case "forEach":
                  return c2[b11];
                default:
                  return ap.get(a11, b11, d3);
              }
            } });
            return c2 = d2 ? /* @__PURE__ */ (function(a11, b11, c3) {
              function* d3() {
                for (let b12 of a11.entries()) c3(b12[0]) || (yield b12);
              }
              return { entries: d3, [Symbol.iterator]: d3, get: (b12) => c3(b12) ? null : a11.get(b12), has: (b12) => !c3(b12) && a11.has(b12), getSetCookie: () => c3("set-cookie") ? [] : a11.getSetCookie(), *keys() {
                for (let b12 of a11.keys()) c3(b12) || (yield b12);
              }, *values() {
                for (let [, a12] of d3()) yield a12;
              }, forEach(a12, c4) {
                for (let [e3, f2] of d3()) a12.call(c4, f2, e3, b11);
              } };
            })(a10, e2, d2) : { get: a10.get.bind(a10), has: a10.has.bind(a10), getSetCookie: a10.getSetCookie.bind(a10), keys: a10.keys.bind(a10), values: a10.values.bind(a10), entries: a10.entries.bind(a10), [Symbol.iterator]: a10[Symbol.iterator].bind(a10), forEach(b11, c3) {
              for (let [d3, f2] of a10.entries()) b11.call(c3, f2, d3, e2);
            } }, e2;
          }
          static fresh(a10) {
            return new Proxy(a10, { get: (a11, b10, c2) => ap.get(a11, b10, c2) });
          }
          merge(a10) {
            return Array.isArray(a10) ? a10.join(", ") : a10;
          }
          static from(a10) {
            return a10 instanceof Headers ? a10 : new aB(a10);
          }
          append(a10, b10) {
            let c2 = this.headers[a10];
            "string" == typeof c2 ? this.headers[a10] = [c2, b10] : Array.isArray(c2) ? c2.push(b10) : this.headers[a10] = b10;
          }
          delete(a10) {
            delete this.headers[a10];
          }
          get(a10) {
            let b10 = this.headers[a10];
            return void 0 !== b10 ? this.merge(b10) : null;
          }
          has(a10) {
            return void 0 !== this.headers[a10];
          }
          set(a10, b10) {
            this.headers[a10] = b10;
          }
          forEach(a10, b10) {
            for (let [c2, d2] of this.entries()) a10.call(b10, d2, c2, this);
          }
          *entries() {
            for (let a10 of Object.keys(this.headers)) {
              let b10 = a10.toLowerCase(), c2 = this.get(b10);
              yield [b10, c2];
            }
          }
          *keys() {
            for (let a10 of Object.keys(this.headers)) {
              let b10 = a10.toLowerCase();
              yield b10;
            }
          }
          *values() {
            for (let a10 of Object.keys(this.headers)) {
              let b10 = this.get(a10);
              yield b10;
            }
          }
          [Symbol.iterator]() {
            return this.entries();
          }
        }
        let aC = Error("Invariant: AsyncLocalStorage accessed in runtime where it is not available");
        class aD {
          disable() {
            throw aC;
          }
          getStore() {
          }
          run() {
            throw aC;
          }
          exit() {
            throw aC;
          }
          enterWith() {
            throw aC;
          }
          static bind(a10) {
            return a10;
          }
        }
        let aE = "u" > typeof globalThis && globalThis.AsyncLocalStorage;
        function aF(a10) {
          let b10 = /* @__PURE__ */ Symbol.for(`@next/${a10}@16.5.2`), c2 = globalThis;
          return c2[b10] ??= aE ? new aE() : new aD();
        }
        function aG(a10) {
          return aE ? aE.bind(a10) : aD.bind(a10);
        }
        let aH = aF("work-async-storage");
        class aI extends Error {
          constructor() {
            super("Cookies can only be modified in a Server Action or Route Handler. Read more: https://nextjs.org/docs/app/api-reference/functions/cookies#options");
          }
          static callable() {
            throw new aI();
          }
        }
        class aJ {
          static seal(a10) {
            return new Proxy(a10, { get(a11, b10, c2) {
              switch (b10) {
                case "clear":
                case "delete":
                case "set":
                  return aI.callable;
                default:
                  return ap.get(a11, b10, c2);
              }
            } });
          }
          static fresh(a10) {
            return new Proxy(a10, { get: (a11, b10, c2) => ap.get(a11, b10, c2) });
          }
        }
        let aK = /* @__PURE__ */ Symbol.for("next.mutated.cookies");
        class aL {
          static wrap(a10, b10) {
            let c2 = new am.ResponseCookies(new Headers());
            for (let b11 of a10.getAll()) c2.set(b11);
            let d2 = [], e2 = /* @__PURE__ */ new Set(), f2 = () => {
              let a11 = aH.getStore();
              if (a11 && (a11.pathWasRevalidated = 1), d2 = c2.getAll().filter((a12) => e2.has(a12.name)), b10) {
                let a12 = [];
                for (let b11 of d2) {
                  let c3 = new am.ResponseCookies(new Headers());
                  c3.set(b11), a12.push(c3.toString());
                }
                b10(a12);
              }
            }, g2 = new Proxy(c2, { get(a11, b11, c3) {
              switch (b11) {
                case aK:
                  return d2;
                case "delete":
                  return function(...b12) {
                    e2.add("string" == typeof b12[0] ? b12[0] : b12[0].name);
                    try {
                      return a11.delete(...b12), g2;
                    } finally {
                      f2();
                    }
                  };
                case "set":
                  return function(...b12) {
                    e2.add("string" == typeof b12[0] ? b12[0] : b12[0].name);
                    try {
                      return a11.set(...b12), g2;
                    } finally {
                      f2();
                    }
                  };
                default:
                  return ap.get(a11, b11, c3);
              }
            } });
            return g2;
          }
        }
        function aM(a10, b10) {
          if ("action" !== a10.phase) throw new aI();
        }
        var aN = ((S = aN || {}).handleRequest = "BaseServer.handleRequest", S.run = "BaseServer.run", S.pipe = "BaseServer.pipe", S.getStaticHTML = "BaseServer.getStaticHTML", S.render = "BaseServer.render", S.renderToResponseWithComponents = "BaseServer.renderToResponseWithComponents", S.renderToResponse = "BaseServer.renderToResponse", S.renderToHTML = "BaseServer.renderToHTML", S.renderError = "BaseServer.renderError", S.renderErrorToResponse = "BaseServer.renderErrorToResponse", S.renderErrorToHTML = "BaseServer.renderErrorToHTML", S.render404 = "BaseServer.render404", S), aO = ((T = aO || {}).loadDefaultErrorComponents = "LoadComponents.loadDefaultErrorComponents", T.loadComponents = "LoadComponents.loadComponents", T.loadRouteModule = "LoadComponents.loadRouteModule", T), aP = ((U = aP || {}).loadModule = "Instrumentation.loadModule", U.register = "Instrumentation.register", U), aQ = ((V = aQ || {}).getRequestHandler = "NextServer.getRequestHandler", V.getRequestHandlerWithMetadata = "NextServer.getRequestHandlerWithMetadata", V.getServer = "NextServer.getServer", V.getServerRequestHandler = "NextServer.getServerRequestHandler", V.createServer = "createServer.createServer", V), aR = ((W = aR || {}).compression = "NextNodeServer.compression", W.getBuildId = "NextNodeServer.getBuildId", W.createComponentTree = "NextNodeServer.createComponentTree", W.clientComponentLoading = "NextNodeServer.clientComponentLoading", W.getLayoutOrPageModule = "NextNodeServer.getLayoutOrPageModule", W.generateStaticRoutes = "NextNodeServer.generateStaticRoutes", W.generateFsStaticRoutes = "NextNodeServer.generateFsStaticRoutes", W.generatePublicRoutes = "NextNodeServer.generatePublicRoutes", W.generateImageRoutes = "NextNodeServer.generateImageRoutes.route", W.sendRenderResult = "NextNodeServer.sendRenderResult", W.proxyRequest = "NextNodeServer.proxyRequest", W.runApi = "NextNodeServer.runApi", W.render = "NextNodeServer.render", W.imageOptimizer = "NextNodeServer.imageOptimizer", W.getPagePath = "NextNodeServer.getPagePath", W.getRoutesManifest = "NextNodeServer.getRoutesManifest", W.findPageComponents = "NextNodeServer.findPageComponents", W.getFontManifest = "NextNodeServer.getFontManifest", W.getServerComponentManifest = "NextNodeServer.getServerComponentManifest", W.getRequestHandler = "NextNodeServer.getRequestHandler", W.renderToHTML = "NextNodeServer.renderToHTML", W.renderError = "NextNodeServer.renderError", W.renderErrorToHTML = "NextNodeServer.renderErrorToHTML", W.render404 = "NextNodeServer.render404", W.startResponse = "NextNodeServer.startResponse", W.route = "route", W.onProxyReq = "onProxyReq", W.apiResolver = "apiResolver", W.internalFetch = "internalFetch", W), aS = ((X = aS || {}).startServer = "startServer.startServer", X), aT = ((Y = aT || {}).getServerSideProps = "Render.getServerSideProps", Y.getStaticProps = "Render.getStaticProps", Y.renderToString = "Render.renderToString", Y.renderDocument = "Render.renderDocument", Y.createBodyResult = "Render.createBodyResult", Y), aU = ((Z = aU || {}).renderToString = "AppRender.renderToString", Z.renderToReadableStream = "AppRender.renderToReadableStream", Z.getBodyResult = "AppRender.getBodyResult", Z.fetch = "AppRender.fetch", Z.waitShellReady = "AppRender.waitShellReady", Z.renderToNodeFizzStream = "AppRender.renderToNodeFizzStream", Z.instantInsights = "AppRender.instantInsights", Z.instantInsightsPrepareValidation = "AppRender.instantInsights.prepareValidation", Z.instantInsightsRunValidation = "AppRender.instantInsights.runValidation", Z.instantInsightsWarmup = "AppRender.instantInsights.warmup", Z.instantInsightsStaticShell = "AppRender.instantInsights.staticShell", Z.instantInsightsValidate = "AppRender.instantInsights.validate", Z.devValidation = "AppRender.devValidation", Z), aV = (($ = aV || {}).ensurePage = "DevBundlerService.ensurePage", $), aW = ((_ = aW || {}).executeRoute = "Router.executeRoute", _), aX = ((aa = aX || {}).runHandler = "Node.runHandler", aa), aY = ((ab = aY || {}).runHandler = "AppRouteRouteHandlers.runHandler", ab), aZ = ((ac = aZ || {}).loadUserland = "AppRouteRouteModule.loadUserland", ac), a$ = ((ad = a$ || {}).prepare = "RouteModule.prepare", ad.loadManifests = "RouteModule.loadManifests", ad), a_ = ((ae = a_ || {}).generateMetadata = "ResolveMetadata.generateMetadata", ae.generateViewport = "ResolveMetadata.generateViewport", ae), a0 = ((af = a0 || {}).execute = "Middleware.execute", af), a1 = ((ag = a1 || {}).request = "Next.request", ag);
        let a2 = /* @__PURE__ */ new Set(["Middleware.execute", "Next.request", "BaseServer.handleRequest", "Render.getServerSideProps", "Render.getStaticProps", "AppRender.fetch", "AppRender.getBodyResult", "AppRender.devValidation", "LoadComponents.loadRouteModule", "Render.renderDocument", "Node.runHandler", "AppRouteRouteHandlers.runHandler", "AppRouteRouteModule.loadUserland", "RouteModule.prepare", "Instrumentation.loadModule", "Instrumentation.register", "ResolveMetadata.generateMetadata", "ResolveMetadata.generateViewport", "NextNodeServer.createComponentTree", "NextNodeServer.findPageComponents", "NextNodeServer.getLayoutOrPageModule", "NextNodeServer.startResponse", "NextNodeServer.clientComponentLoading"]), a3 = /* @__PURE__ */ new Set(["NextNodeServer.findPageComponents", "NextNodeServer.createComponentTree", "NextNodeServer.clientComponentLoading"]);
        function a4(a10) {
          return null !== a10 && "object" == typeof a10 && "then" in a10 && "function" == typeof a10.then;
        }
        let a5 = process.env.NEXT_OTEL_PERFORMANCE_PREFIX;
        function a6() {
        }
        /* @__PURE__ */ Symbol.for("@next/local-span-recorder@16.5.2");
        let { context: a7, propagation: a8, trace: a9, SpanStatusCode: ba, SpanKind: bb, ROOT_CONTEXT: bc } = b = a.r(59110);
        class bd extends Error {
          constructor(a10, b10) {
            super(), this.bubble = a10, this.result = b10;
          }
        }
        let be = (a10, b10, c2) => {
          "object" == typeof b10 && null !== b10 && b10 instanceof bd && b10.bubble ? a10.setAttribute("next.bubble", true) : (b10 && (a10.recordException(b10), a10.setAttribute("error.type", b10.name)), a10.setStatus({ code: ba.ERROR, message: null == b10 ? void 0 : b10.message })), a10.end(c2);
        }, bf = /* @__PURE__ */ new Map(), bg = b.createContextKey("next.rootSpanId"), bh = 0, bi = { set(a10, b10, c2) {
          a10.push({ key: b10, value: c2 });
        } }, bj = (d = new class a {
          getTracerInstance() {
            return a9.getTracer("next.js", "16.5.2");
          }
          isOpenTelemetryEnabled() {
            var a10, b10;
            let c2 = a9.getSpan(a7.active());
            if (null == c2 ? void 0 : c2.isRecording()) return true;
            let d2 = a9.getTracerProvider();
            return !("getDelegate" in d2) || (null == d2.getDelegate || null == (b10 = d2.getDelegate.call(d2)) || null == (a10 = b10.constructor) ? void 0 : a10.name) !== "NoopTracerProvider";
          }
          getContext() {
            return a7;
          }
          getTracePropagationData() {
            let a10 = a7.active(), b10 = [];
            return a8.inject(a10, b10, bi), b10;
          }
          getTraceContextHeaders() {
            let a10 = a7.active();
            if (!a9.getSpanContext(a10) || !this.isOpenTelemetryEnabled()) return;
            let b10 = {};
            a8.inject(a10, b10);
            let { traceparent: c2, tracestate: d2 } = b10;
            if (c2) return { traceparent: c2, tracestate: d2 };
          }
          hasActiveSpanContext() {
            let a10 = a9.getSpanContext(a7.active());
            return !!(a10 && a9.isSpanContextValid(a10));
          }
          getActiveScopeSpan() {
            var a10;
            return (null == (a10 = a6()) ? void 0 : a10.getLocalParentSpan(a9.getSpanContext(a7.active()))) ?? a9.getSpan(a7.active());
          }
          withPropagatedContext(a10, b10, c2, d2 = false) {
            let e2 = a7.active();
            if (!a5 && !this.isOpenTelemetryEnabled() && !a9.getSpanContext(e2)) return b10();
            if (d2) {
              let d3 = a8.extract(bc, a10, c2);
              if (a9.getSpanContext(d3)) return a7.with(d3, b10);
              let f3 = a8.extract(e2, a10, c2);
              return a7.with(f3, b10);
            }
            if (a9.getSpanContext(e2)) return b10();
            let f2 = a8.extract(e2, a10, c2);
            return a7.with(f2, b10);
          }
          trace(...a10) {
            let [b10, c2, d2] = a10, e2 = !!a5 || this.isOpenTelemetryEnabled(), f2 = a6(), g2 = (null == f2 ? void 0 : f2.isLocalSpanRecordingEnabled()) ?? false, h2 = (null == f2 ? void 0 : f2.isLocalSpanSinkActive()) ?? false;
            if (!e2 && !g2) return "function" == typeof c2 ? c2() : d2();
            let { fn: i2, options: j2 } = "function" == typeof c2 ? { fn: c2, options: {} } : { fn: d2, options: { ...c2 } }, k2 = j2.spanName ?? b10, l2 = j2.parentSpan ?? this.getActiveScopeSpan(), m2 = l2 && (null == f2 ? void 0 : f2.isOpenTelemetryIsolatedSpan(l2)) ? l2 : void 0, n2 = !h2 && !m2 && (a2.has(b10) || "1" === process.env.NEXT_OTEL_VERBOSE);
            if (!(n2 || g2) || j2.hideSpan) return i2();
            let o2 = !m2 && j2.parentSpan ? this.getSpanContext(j2.parentSpan) : a7.active(), p2 = o2.getValue(bg), q2 = "number" != typeof p2 || !bf.has(p2), r2 = bh++;
            return j2.attributes = { "next.span_category": "nextjs", "next.span_name": k2, "next.span_type": b10, ...j2.attributes }, a7.with(o2.setValue(bg, r2), () => this.runWithActiveSpan(k2, j2, o2, e2 && n2, g2, l2, void 0 !== m2 || h2, (a11) => {
              let c3;
              a5 && b10 && a3.has(b10) && (c3 = "performance" in globalThis && "measure" in performance ? globalThis.performance.now() : void 0);
              let d3 = false, e3 = () => {
                !d3 && (d3 = true, bf.delete(r2), c3 && performance.measure(`${a5}:next-${(b10.split(".").pop() || "").replace(/[A-Z]/g, (a12) => "-" + a12.toLowerCase())}`, { start: c3, end: performance.now() }));
              };
              if (q2 && bf.set(r2, new Map(Object.entries(j2.attributes ?? {}))), i2.length > 1) try {
                return i2(a11, (b11) => {
                  b11 ? be(a11, b11, j2.endTime) : a11.end(j2.endTime);
                });
              } catch (b11) {
                throw be(a11, b11, j2.endTime), b11;
              } finally {
                e3();
              }
              try {
                let b11 = i2(a11);
                if (a4(b11)) return b11.then((b12) => (a11.end(j2.endTime), b12)).catch((b12) => {
                  throw be(a11, b12, j2.endTime), b12;
                }).finally(e3);
                return a11.end(j2.endTime), e3(), b11;
              } catch (b11) {
                throw be(a11, b11, j2.endTime), e3(), b11;
              }
            }));
          }
          runWithActiveSpan(a10, b10, c2, d2, e2, f2, g2, h2) {
            if (d2) return this.getTracerInstance().startActiveSpan(a10, b10, (d3) => {
              if (!e2) return h2(d3);
              let i3 = this.createLocalRecordingSpan(a10, b10, c2, d3, f2, g2);
              return a6().withLocalSpan(i3, () => h2(i3), a9.getSpanContext(a7.active()));
            });
            let i2 = this.createLocalRecordingSpan(a10, b10, c2, void 0, f2, g2);
            return a6().withLocalSpan(i2, () => h2(i2), a9.getSpanContext(a7.active()));
          }
          createLocalRecordingSpan(a10, b10, c2, d2, e2, f2 = false) {
            let g2 = (null == e2 ? void 0 : e2.spanContext()) ?? a9.getSpanContext(c2), h2 = null == d2 ? void 0 : d2.spanContext();
            return a6().createLocalSpan({ name: a10, attributes: b10.attributes, links: b10.links, startTime: b10.startTime, delegateSpan: d2, publicParentSpan: a9.getSpan(c2), traceId: (null == h2 ? void 0 : h2.traceId) ?? (null == g2 ? void 0 : g2.traceId), spanId: null == h2 ? void 0 : h2.spanId, parentSpanId: null == g2 ? void 0 : g2.spanId, isolateOpenTelemetry: f2 });
          }
          wrap(...a10) {
            let b10 = this, [c2, d2, e2] = 3 === a10.length ? a10 : [a10[0], {}, a10[1]];
            return a2.has(c2) || "1" === process.env.NEXT_OTEL_VERBOSE ? function() {
              let a11 = d2;
              "function" == typeof a11 && "function" == typeof e2 && (a11 = a11.apply(this, arguments));
              let f2 = arguments.length - 1, g2 = arguments[f2];
              if ("function" != typeof g2) return b10.trace(c2, a11, () => e2.apply(this, arguments));
              {
                let d3 = b10.getContext().bind(a7.active(), g2);
                return b10.trace(c2, a11, (a12, b11) => (arguments[f2] = function(a13) {
                  return null == b11 || b11(a13), d3.apply(this, arguments);
                }, e2.apply(this, arguments)));
              }
            } : e2;
          }
          startSpan(...a10) {
            let [b10, c2] = a10, d2 = c2 ? { ...c2, attributes: { "next.span_category": "nextjs", ...c2.attributes } } : { attributes: { "next.span_category": "nextjs" } }, e2 = a6(), f2 = d2.parentSpan ?? this.getActiveScopeSpan(), g2 = f2 && (null == e2 ? void 0 : e2.isOpenTelemetryIsolatedSpan(f2)) ? f2 : void 0, h2 = !g2 && d2.parentSpan ? this.getSpanContext(d2.parentSpan) : a7.active(), i2 = (null == e2 ? void 0 : e2.isLocalSpanRecordingEnabled()) ?? false, j2 = (null == e2 ? void 0 : e2.isLocalSpanSinkActive()) ?? false;
            if (!i2) return this.getTracerInstance().startSpan(b10, d2, h2);
            let k2 = !j2 && !g2 && this.isOpenTelemetryEnabled() ? this.getTracerInstance().startSpan(b10, d2, h2) : void 0;
            return this.createLocalRecordingSpan(b10, d2, h2, k2, f2, void 0 !== g2 || j2);
          }
          getSpanContext(a10) {
            let b10 = a6(), c2 = (null == b10 ? void 0 : b10.isLocalRecordingSpan(a10)) ? b10.getOpenTelemetrySpan(a10) : a10;
            return c2 ? a9.setSpan(a7.active(), c2) : a9.deleteSpan(a7.active());
          }
          getRootSpanAttributes() {
            let a10 = a7.active().getValue(bg);
            return bf.get(a10);
          }
          setRootSpanAttribute(a10, b10) {
            let c2 = a7.active().getValue(bg), d2 = bf.get(c2);
            d2 && !d2.has(a10) && d2.set(a10, b10);
          }
          withSpan(a10, b10) {
            let c2 = a6();
            if (null == c2 ? void 0 : c2.isLocalRecordingSpan(a10)) {
              let d2 = c2.isOpenTelemetryIsolatedSpan(a10) ? a7.active() : this.getSpanContext(a10);
              return a7.with(d2, () => c2.withLocalSpan(a10, b10, a9.getSpanContext(d2)));
            }
            return a7.with(a9.setSpan(a7.active(), a10), b10);
          }
        }(), () => d), bk = "__prerender_bypass";
        /* @__PURE__ */ Symbol("__next_preview_data"), Symbol(bk);
        class bl {
          constructor(a10, b10, c2, d2) {
            var e2;
            let f2 = a10 && (function(a11, b11) {
              if ("function" == typeof a11.get) {
                let c3 = aB.from(a11);
                return { isOnDemandRevalidate: c3.get(m) === b11.previewModeId, revalidateOnlyGenerated: c3.has(n) };
              }
              return { isOnDemandRevalidate: a11[m] === b11.previewModeId, revalidateOnlyGenerated: a11.hasOwnProperty(n) };
            })(b10, a10).isOnDemandRevalidate, g2 = null == (e2 = c2.get(bk)) ? void 0 : e2.value;
            this._isEnabled = !!(!f2 && g2 && a10 && g2 === a10.previewModeId), this._previewModeId = null == a10 ? void 0 : a10.previewModeId, this._mutableCookies = d2;
          }
          get isEnabled() {
            return this._isEnabled;
          }
          enable() {
            if (!this._previewModeId) throw Error("Invariant: previewProps missing previewModeId this should never happen");
            this._mutableCookies.set({ name: bk, value: this._previewModeId, httpOnly: true, sameSite: "none", secure: true, path: "/" }), this._isEnabled = true;
          }
          disable() {
            this._mutableCookies.set({ name: bk, value: "", httpOnly: true, sameSite: "none", secure: true, path: "/", expires: /* @__PURE__ */ new Date(0) }), this._isEnabled = false;
          }
        }
        let bm = new Set([...aw, "x-nextjs-request-id", "x-nextjs-html-request-id"].map((a10) => a10.toLowerCase()));
        function bn(a10, b10) {
          if ("x-middleware-set-cookie" in a10 && "string" == typeof a10["x-middleware-set-cookie"]) {
            let c2 = a10["x-middleware-set-cookie"], d2 = new Headers();
            for (let a11 of y(c2)) d2.append("set-cookie", a11);
            for (let a11 of new am.ResponseCookies(d2).getAll()) b10.set(a11);
          }
        }
        let bo = aF("work-unit-async-storage");
        function bp(a10) {
          switch (a10.type) {
            case "request":
            case "prerender":
            case "prerender-runtime":
            case "prerender-client":
            case "validation-client":
              return a10.resumeDataCache;
            case "cache":
            case "private-cache":
            case "unstable-cache":
            case "prerender-legacy":
            case "build-time-generator":
              return null;
            default:
              return a10;
          }
        }
        var bq = a.i(99734);
        class br extends Error {
          constructor(a10, b10) {
            super(`Invariant: ${a10.endsWith(".") ? a10 : a10 + "."} This is a bug in Next.js.`, b10), this.name = "InvariantError";
          }
        }
        var bs = a.i(51615);
        function bt() {
        }
        new TextEncoder();
        let bu = new TextEncoder();
        function bv(a10) {
          throw new br("Node.js Readable cannot be converted to a web stream in the edge runtime");
        }
        function bw(a10) {
          return new ReadableStream({ start(b10) {
            b10.enqueue(bu.encode(a10)), b10.close();
          } });
        }
        function bx(a10) {
          return new ReadableStream({ start(b10) {
            b10.enqueue(a10), b10.close();
          } });
        }
        process.env.NEXT_PRIVATE_DEBUG_CACHE, /* @__PURE__ */ Symbol.for("@next/cache-handlers");
        let by = /* @__PURE__ */ Symbol.for("@next/cache-handlers-map"), bz = /* @__PURE__ */ Symbol.for("@next/cache-handlers-set");
        /* @__PURE__ */ Symbol.for("@next/custom-cache-handlers-registration"), /* @__PURE__ */ Symbol.for("@next/cache-handlers-private"), /* @__PURE__ */ Symbol.for("@next/cache-handlers-built-in"), /* @__PURE__ */ Symbol.for("@next/cache-handlers-dev-fronts"), /* @__PURE__ */ Symbol.for("@next/cache-handlers-dev-tiered"), /* @__PURE__ */ Symbol.for("@next/cache-handlers-memory-disabled");
        let bA = globalThis;
        function bB() {
          let a10 = bA[by];
          if (a10) return a10.entries();
        }
        function bC(a10) {
          return { pendingRevalidatedTags: a10.pendingRevalidatedTags ? a10.pendingRevalidatedTags.map((a11) => ({ ...a11 })) : [], pendingRevalidates: { ...a10.pendingRevalidates }, pendingRevalidateWrites: a10.pendingRevalidateWrites ? [...a10.pendingRevalidateWrites] : [] };
        }
        function bD({ tag: a10, profile: b10 }) {
          return JSON.stringify([a10, typeof b10, b10]);
        }
        function bE(a10, b10) {
          let c2 = new Map(a10.pendingRevalidatedTags.map((a11) => [bD(a11), a11.revalidatedAt])), d2 = new Set(a10.pendingRevalidateWrites);
          return { pendingRevalidatedTags: b10.pendingRevalidatedTags.filter((a11) => {
            let b11 = c2.get(bD(a11));
            return void 0 === b11 || a11.revalidatedAt > b11;
          }), pendingRevalidates: Object.fromEntries(Object.entries(b10.pendingRevalidates).filter(([b11, c3]) => a10.pendingRevalidates[b11] !== c3)), pendingRevalidateWrites: b10.pendingRevalidateWrites.filter((a11) => !d2.has(a11)) };
        }
        function bF(a10, b10) {
          let c2 = [], d2 = (null == b10 ? void 0 : b10.pendingRevalidatedTags) ?? a10.pendingRevalidatedTags ?? [];
          return d2.length > 0 && c2.push((async function(a11, b11, c3) {
            if (0 === a11.length) return;
            let d3 = (function() {
              let a12 = bA[bz];
              if (a12) return Array.from(a12);
            })() ?? [], e2 = [], f2 = /* @__PURE__ */ new Map();
            for (let b12 of a11) {
              let a12, c4 = b12.profile;
              for (let [b13] of f2) if ("string" == typeof b13 && "string" == typeof c4 && b13 === c4 || "object" == typeof b13 && "object" == typeof c4 && JSON.stringify(b13) === JSON.stringify(c4) || b13 === c4) {
                a12 = b13;
                break;
              }
              let d4 = a12 || c4;
              f2.has(d4) || f2.set(d4, []), f2.get(d4).push(b12.tag);
            }
            for (let [a12, g2] of f2) {
              let f3;
              if (a12) {
                let b12;
                if ("object" == typeof a12) b12 = a12;
                else if ("string" == typeof a12 && !(b12 = null == c3 ? void 0 : c3.cacheLifeProfiles[a12])) throw Error(`Invalid profile provided "${a12}" must be configured under cacheLife in next.config or be "max"`);
                b12 && (f3 = { expire: b12.expire });
              }
              for (let b12 of d3) a12 ? e2.push(null == b12.updateTags ? void 0 : b12.updateTags.call(b12, g2, f3)) : e2.push(null == b12.updateTags ? void 0 : b12.updateTags.call(b12, g2));
              b11 && e2.push(b11.revalidateTag(g2, f3));
            }
            await Promise.all(e2);
          })(d2, a10.incrementalCache, a10)), c2.push(...Object.values((null == b10 ? void 0 : b10.pendingRevalidates) ?? a10.pendingRevalidates ?? {})), c2.push(...(null == b10 ? void 0 : b10.pendingRevalidateWrites) ?? a10.pendingRevalidateWrites ?? []), 0 !== c2.length && Promise.all(c2).then(() => void 0);
        }
        let bG = aF("after-task-async-storage");
        class bH {
          constructor({ waitUntil: a10, onClose: b10, onTaskError: c2 }) {
            this.isRequestClosed = false, this.initialOnCloseError = null, this.workUnitStores = /* @__PURE__ */ new Set(), this.executedRevalidations = void 0, this.revalidateOnClose = void 0, this.waitUntil = a10, this.onClose = b10, this.onTaskError = c2, this.callbackQueue = new bq.default(), this.callbackQueue.pause();
            try {
              b10(() => {
                for (let a12 of (this.isRequestClosed = true, this.workUnitStores)) a12.phase = "after";
                let a11 = this.revalidateOnClose;
                this.revalidateOnClose = void 0, null == a11 || a11();
              });
            } catch (a11) {
              this.initialOnCloseError = { error: a11 };
            }
          }
          scheduleRevalidationsOnClose(a10) {
            !this.waitUntil || this.initialOnCloseError || this.isRequestClosed || this.revalidateOnClose || this.waitUntil(new Promise((b10, c2) => {
              this.revalidateOnClose = aG(() => {
                try {
                  let c3 = bC(a10), d2 = this.executedRevalidations;
                  this.executedRevalidations = void 0, b10(bF(a10, d2 ? bE(d2, c3) : c3) || void 0);
                } catch (a11) {
                  c2(a11);
                }
              });
            }));
          }
          executeRevalidations(a10) {
            let b10 = bF(a10);
            return this.scheduleRevalidationsOnClose(a10), this.revalidateOnClose && (this.executedRevalidations = bC(a10)), b10;
          }
          after(a10, b10) {
            if (this.initialOnCloseError) throw new br("An onClose call failed, which means after() can't work correctly.", { cause: this.initialOnCloseError.error });
            if (this.workUnitStores.add(b10), a4(a10)) this.addThenable(a10);
            else if ("function" == typeof a10) this.addCallback(a10, b10);
            else throw Error("`after()`: Argument must be a promise or a function");
          }
          addThenable(a10) {
            this.waitUntil || bI(), this.waitUntil(new Promise((b10) => {
              a10.then(() => {
                b10();
              }, (a11) => {
                b10(), this.reportTaskError("promise", a11);
              });
            }));
          }
          addCallback(a10, b10) {
            this.waitUntil || bI();
            let c2 = bG.getStore(), d2 = c2 ? c2.rootTaskSpawnPhase : b10.phase;
            this.runCallbacksOnClosePromise || (this.runCallbacksOnClosePromise = this.runCallbacksOnClose(), this.waitUntil(this.runCallbacksOnClosePromise));
            let e2 = aG(async () => {
              try {
                b10.phase = "after", await bG.run({ rootTaskSpawnPhase: d2 }, () => a10());
              } catch (a11) {
                this.reportTaskError("function", a11);
              }
            });
            this.callbackQueue.add(e2);
          }
          async runCallbacksOnClose() {
            return this.isRequestClosed ? await new Promise((a10) => {
              setTimeout(a10, 0);
            }) : await new Promise((a10) => this.onClose(a10)), this.runCallbacks();
          }
          async runCallbacks() {
            if (0 === this.callbackQueue.size) return;
            let a10 = aH.getStore();
            if (!a10) throw new br("Missing workStore in AfterContext.runCallbacks");
            return (async function(a11, b10) {
              if (!a11) return b10();
              let c2 = bC(a11);
              try {
                return await b10();
              } finally {
                let b11 = bE(c2, bC(a11));
                await bF(a11, b11);
              }
            })(a10, () => (this.callbackQueue.start(), this.callbackQueue.onIdle()));
          }
          reportTaskError(a10, b10) {
            if (console.error("promise" === a10 ? "A promise passed to `after()` rejected:" : "An error occurred in a function passed to `after()`:", b10), this.onTaskError) try {
              null == this.onTaskError || this.onTaskError.call(this, b10);
            } catch (a11) {
              console.error(new br("`onTaskError` threw while handling an error thrown from an `after` task", { cause: a11 }));
            }
          }
        }
        function bI() {
          throw Error("`after()` will not work correctly, because `waitUntil` is not available in the current environment.");
        }
        function bJ(a10) {
          let b10, c2 = { then: (d2, e2) => (b10 || (b10 = Promise.resolve(a10())), b10.then((a11) => {
            c2.value = a11;
          }).catch(() => {
          }), b10.then(d2, e2)) };
          return c2;
        }
        class bK {
          onClose(a10) {
            if (this.isClosed) throw Error("Cannot subscribe to a closed CloseController");
            this.target.addEventListener("close", a10), this.listeners++;
          }
          dispatchClose() {
            if (this.isClosed) throw Error("Cannot close a CloseController multiple times");
            this.listeners > 0 && this.target.dispatchEvent(new Event("close")), this.isClosed = true;
          }
          constructor() {
            this.target = new EventTarget(), this.listeners = 0, this.isClosed = false;
          }
        }
        let bL = "x-middleware-override-headers", bM = "x-middleware-request-";
        function bN(a10) {
          let [, b10, c2] = (null == a10 ? void 0 : a10.toLowerCase().split("-")) ?? [];
          return b10 && c2 ? `${b10}-${c2}` : void 0;
        }
        function bO(a10) {
          return "traceparent" === a10 || "tracestate" === a10;
        }
        function bP(a10, b10, c2) {
          a10.set(bM + "traceparent", c2.traceparent), b10.push("traceparent"), c2.tracestate ? (a10.set(bM + "tracestate", c2.tracestate), b10.push("tracestate")) : a10.delete(bM + "tracestate"), a10.set(bL, b10.join(","));
        }
        function bQ() {
          return { previewModeId: process.env.__NEXT_PREVIEW_MODE_ID || "", previewModeSigningKey: process.env.__NEXT_PREVIEW_MODE_SIGNING_KEY || "", previewModeEncryptionKey: process.env.__NEXT_PREVIEW_MODE_ENCRYPTION_KEY || "" };
        }
        let bR = /* @__PURE__ */ Symbol.for("@next/request-context"), bS = /[^\t\x20-\x7e]/, bT = /[^\t\x20-\x7e]+/g;
        function bU(a10) {
          return bS.test(a10) ? a10.replace(bT, (a11) => encodeURIComponent(a11)) : a10;
        }
        let bV = /* @__PURE__ */ Symbol.for("NextInternalRequestMeta"), bW = { get default() {
          throw new br("Proxy does not support `use cache`, so reading its `default` cacheLife profile is unexpected.");
        } };
        class bX extends ao {
          constructor(a10) {
            super(a10.input, a10.init), this.sourcePage = a10.page;
          }
          get request() {
            throw new j({ page: this.sourcePage });
          }
          respondWith() {
            throw new j({ page: this.sourcePage });
          }
          waitUntil() {
            throw new j({ page: this.sourcePage });
          }
        }
        let bY = { keys: (a10) => Array.from(a10.keys()), get: (a10, b10) => a10.get(b10) ?? void 0 }, bZ = (a10, b10) => bj().withPropagatedContext(a10.headers, b10, bY), b$ = false, b_ = ["(..)(..)", "(.)", "(..)", "(...)"], b0 = /\/[^/]*\[[^/]+\][^/]*(?=\/|$)/, b1 = /\/\[[^/]+\](?=\/|$)/;
        class b2 {
          constructor(a10 = []) {
            this.normalizers = a10;
          }
          push(a10) {
            this.normalizers.push(a10);
          }
          normalize(a10) {
            return this.normalizers.reduce((a11, b10) => b10.normalize(a11), a10);
          }
        }
        class b3 {
          normalize(a10) {
            return a10.replace(/%5F/g, "_");
          }
        }
        var b4 = ((ah = {}).PAGES = "PAGES", ah.PAGES_API = "PAGES_API", ah.APP_PAGE = "APP_PAGE", ah.APP_ROUTE = "APP_ROUTE", ah.APP_ROUTE_GO = "APP_ROUTE_GO", ah.IMAGE = "IMAGE", ah);
        let b5 = "route-cache", b6 = new class extends b2 {
          constructor() {
            super([{ normalize: az }, new b3()]);
          }
          normalize(a10) {
            return super.normalize(a10);
          }
        }();
        function b7(a10, b10, c2, d2) {
          if (!c2) return false;
          let e2 = null === c2.dataRoute ? b4.APP_ROUTE : c2.dataRoute.endsWith(".json") ? b4.PAGES : c2.dataRoute.endsWith(".rsc") ? b4.APP_PAGE : void 0;
          return e2 === b10.kind && (("srcRoute" in c2 ? c2.srcRoute : c2.fallbackSourceRoute) ?? (e2 === b4.PAGES ? M(a10, d2).pathname : a10)) === (e2 === b4.PAGES ? b10.sourceRoute : b6.normalize(b10.sourceRoute));
        }
        function b8(b10, c2) {
          let d2;
          if (!c2) throw new br("Response cache requires a source route");
          let { sourceRoute: e2 } = c2;
          return d2 = a.r(63398)().update(new TextEncoder().encode(e2)).digest("hex"), `/${b5}/${c2.kind}/${d2}/$${/^\/index(\/|$)/.test(b10) && !(function(a10, b11 = true) {
            return (void 0 !== a10.split("/").find((a11) => b_.find((b12) => a11.startsWith(b12))) && (a10 = (function(a11) {
              let b12, c3, d3;
              for (let e3 of a11.split("/")) if (c3 = b_.find((a12) => e3.startsWith(a12))) {
                [b12, d3] = a11.split(c3, 2);
                break;
              }
              if (!b12 || !c3 || !d3) throw Error(`Invalid interception route: ${a11}. Must be in the format /<intercepting route>/(..|...|..)(..)/<intercepted route>`);
              switch (b12 = az(b12), c3) {
                case "(.)":
                  d3 = "/" === b12 ? `/${d3}` : b12 + "/" + d3;
                  break;
                case "(..)":
                  if ("/" === b12) throw Error(`Invalid interception route: ${a11}. Cannot use (..) marker at the root level, use (.) instead.`);
                  d3 = b12.split("/").slice(0, -1).concat(d3).join("/");
                  break;
                case "(...)":
                  d3 = "/" + d3;
                  break;
                case "(..)(..)":
                  let e3 = b12.split("/");
                  if (e3.length <= 2) throw Error(`Invalid interception route: ${a11}. Cannot use (..)(..) marker at the root level or one level up.`);
                  d3 = e3.slice(0, -2).concat(d3).join("/");
                  break;
                default:
                  throw Error("Invariant: unexpected marker");
              }
              return { interceptingRoute: b12, interceptedRoute: d3 };
            })(a10).interceptedRoute), b11) ? b1.test(a10) : b0.test(a10);
          })(b10) ? `/index${b10}` : "/" === b10 ? "/index" : ay(b10)}`;
        }
        var b9 = ((ai = {}).APP_PAGE = "APP_PAGE", ai.APP_ROUTE = "APP_ROUTE", ai.PAGES = "PAGES", ai.FETCH = "FETCH", ai.REDIRECT = "REDIRECT", ai.IMAGE = "IMAGE", ai), ca = ((aj = {}).APP_PAGE = "APP_PAGE", aj.APP_ROUTE = "APP_ROUTE", aj.PAGES = "PAGES", aj.FETCH = "FETCH", aj.IMAGE = "IMAGE", aj);
        function cb() {
          let a10, b10, c2 = new Promise((c3, d2) => {
            a10 = c3, b10 = d2;
          });
          return { resolve: a10, reject: b10, promise: c2 };
        }
        class cc {
          constructor(a10, b10, c2) {
            this.prev = null, this.next = null, this.key = a10, this.data = b10, this.size = c2;
          }
        }
        class cd {
          constructor() {
            this.prev = null, this.next = null;
          }
        }
        class ce {
          constructor(a10, b10, c2) {
            this.cache = /* @__PURE__ */ new Map(), this.totalSize = 0, this.maxSize = a10, this.calculateSize = b10, this.onEvict = c2, this.head = new cd(), this.tail = new cd(), this.head.next = this.tail, this.tail.prev = this.head;
          }
          addToHead(a10) {
            a10.prev = this.head, a10.next = this.head.next, this.head.next.prev = a10, this.head.next = a10;
          }
          removeNode(a10) {
            a10.prev.next = a10.next, a10.next.prev = a10.prev;
          }
          moveToHead(a10) {
            this.removeNode(a10), this.addToHead(a10);
          }
          removeTail() {
            let a10 = this.tail.prev;
            return this.removeNode(a10), a10;
          }
          set(a10, b10) {
            let c2 = (null == this.calculateSize ? void 0 : this.calculateSize.call(this, b10, a10)) ?? 1;
            if (c2 <= 0) throw Error(`LRUCache: calculateSize returned ${c2}, but size must be > 0. Items with size 0 would never be evicted, causing unbounded cache growth.`);
            if (c2 > this.maxSize) return console.warn("Single item size exceeds maxSize"), false;
            let d2 = this.cache.get(a10);
            if (d2) d2.data = b10, this.totalSize = this.totalSize - d2.size + c2, d2.size = c2, this.moveToHead(d2);
            else {
              let d3 = new cc(a10, b10, c2);
              this.cache.set(a10, d3), this.addToHead(d3), this.totalSize += c2;
            }
            for (; this.totalSize > this.maxSize && this.cache.size > 0; ) {
              let a11 = this.removeTail();
              this.cache.delete(a11.key), this.totalSize -= a11.size, null == this.onEvict || this.onEvict.call(this, a11.key, a11.data);
            }
            return true;
          }
          has(a10) {
            return this.cache.has(a10);
          }
          get(a10) {
            let b10 = this.cache.get(a10);
            if (b10) return this.moveToHead(b10), b10.data;
          }
          *[Symbol.iterator]() {
            let a10 = this.head.next;
            for (; a10 && a10 !== this.tail; ) {
              let b10 = a10;
              yield [b10.key, b10.data], a10 = a10.next;
            }
          }
          remove(a10) {
            let b10 = this.cache.get(a10);
            b10 && (this.removeNode(b10), this.cache.delete(a10), this.totalSize -= b10.size);
          }
          get size() {
            return this.cache.size;
          }
          get currentSize() {
            return this.totalSize;
          }
        }
        let { env: cf, stdout: cg } = (null == (al = globalThis) ? void 0 : al.process) ?? {}, ch = cf && !cf.NO_COLOR && (cf.FORCE_COLOR || (null == cg ? void 0 : cg.isTTY) && !cf.CI && "dumb" !== cf.TERM);
        (null == cg ? void 0 : cg.isTTY) || cf.NEXT_PRIVATE_PROMPT_OUTPUT;
        let ci = (a10, b10, c2, d2) => {
          let e2 = a10.substring(0, d2) + c2, f2 = a10.substring(d2 + b10.length), g2 = f2.indexOf(b10);
          return ~g2 ? e2 + ci(f2, b10, c2, g2) : e2 + f2;
        }, cj = (a10, b10, c2 = a10) => ch ? (d2) => {
          let e2 = "" + d2, f2 = e2.indexOf(b10, a10.length);
          return ~f2 ? a10 + ci(e2, b10, c2, f2) + b10 : a10 + e2 + b10;
        } : String, ck = cj("\x1B[1m", "\x1B[22m", "\x1B[22m\x1B[1m");
        cj("\x1B[2m", "\x1B[22m", "\x1B[22m\x1B[2m"), cj("\x1B[3m", "\x1B[23m"), cj("\x1B[4m", "\x1B[24m"), cj("\x1B[7m", "\x1B[27m"), cj("\x1B[8m", "\x1B[28m"), cj("\x1B[9m", "\x1B[29m"), cj("\x1B[30m", "\x1B[39m");
        let cl = cj("\x1B[31m", "\x1B[39m"), cm = cj("\x1B[32m", "\x1B[39m"), cn = cj("\x1B[33m", "\x1B[39m");
        cj("\x1B[34m", "\x1B[39m");
        let co = cj("\x1B[35m", "\x1B[39m");
        cj("\x1B[38;2;173;127;168m", "\x1B[39m"), cj("\x1B[36m", "\x1B[39m");
        let cp = cj("\x1B[37m", "\x1B[39m");
        cj("\x1B[90m", "\x1B[39m"), cj("\x1B[40m", "\x1B[49m"), cj("\x1B[41m", "\x1B[49m"), cj("\x1B[42m", "\x1B[49m"), cj("\x1B[43m", "\x1B[49m"), cj("\x1B[44m", "\x1B[49m"), cj("\x1B[45m", "\x1B[49m"), cj("\x1B[46m", "\x1B[49m"), cj("\x1B[47m", "\x1B[49m"), cp(ck("\u25CB")), cl(ck("\u2A2F")), cn(ck("\u26A0")), cp(ck(" ")), cm(ck("\u2713")), co(ck("\xBB")), new ce(1e4, (a10) => a10.length), new ce(1e4, (a10) => a10.length);
        let cq = "ResponseAborted";
        class cr extends Error {
          constructor(...a10) {
            super(...a10), this.name = cq;
          }
        }
        function cs(a10) {
          return (null == a10 ? void 0 : a10.name) === "AbortError" || (null == a10 ? void 0 : a10.name) === cq;
        }
        let ct = "performance" in globalThis && process.env.NEXT_OTEL_PERFORMANCE_PREFIX;
        function cu(a10) {
          return null !== a10 && "object" == typeof a10 && "function" == typeof a10.pipe && "function" == typeof a10.on && !(a10 instanceof ReadableStream);
        }
        class cv {
          static #a = this.EMPTY = new cv(null, { metadata: {}, contentType: null });
          static fromStatic(a10, b10) {
            return new cv(a10, { metadata: {}, contentType: b10 });
          }
          constructor(a10, { contentType: b10, waitUntil: c2, metadata: d2 }) {
            this.response = a10, this.contentType = b10, this.metadata = d2, this.waitUntil = c2;
          }
          assignMetadata(a10) {
            Object.assign(this.metadata, a10);
          }
          get isNull() {
            return null === this.response;
          }
          get isDynamic() {
            return "string" != typeof this.response;
          }
          toUnchunkedString(a10 = false) {
            if (null === this.response) return "";
            if ("string" != typeof this.response) {
              if (!a10) throw new br("dynamic responses cannot be unchunked. This is a bug in Next.js");
              return (async function(a11) {
                let b10 = new TextDecoder("utf-8", { fatal: true }), c2 = "";
                for await (let d2 of a11) c2 += b10.decode(d2, { stream: true });
                return c2 + b10.decode();
              })(this.readable);
            }
            return this.response;
          }
          get readable() {
            return null === this.response ? new ReadableStream({ start(a10) {
              a10.close();
            } }) : "string" == typeof this.response ? bw(this.response) : bs.Buffer.isBuffer(this.response) ? bx(this.response) : Array.isArray(this.response) ? (function(...a10) {
              if (0 === a10.length) return new ReadableStream({ start(a11) {
                a11.close();
              } });
              if (1 === a10.length) return a10[0];
              let { readable: b10, writable: c2 } = new TransformStream(), d2 = a10[0].pipeTo(c2, { preventClose: true }), e2 = 1;
              for (; e2 < a10.length - 1; e2++) {
                let b11 = a10[e2];
                d2 = d2.then(() => b11.pipeTo(c2, { preventClose: true }));
              }
              let f2 = a10[e2];
              return (d2 = d2.then(() => f2.pipeTo(c2))).catch(bt), b10;
            })(...this.response) : cu(this.response) ? bv(this.response) : this.response;
          }
          coerce() {
            return null === this.response ? [] : "string" == typeof this.response ? [bw(this.response)] : Array.isArray(this.response) ? this.response : bs.Buffer.isBuffer(this.response) ? [bx(this.response)] : cu(this.response) ? [bv(this.response)] : [this.response];
          }
          pipeThrough(a10) {
            this.response = this.readable.pipeThrough(a10);
          }
          unshift(a10) {
            this.response = this.coerce(), this.response.unshift(a10);
          }
          push(a10) {
            this.response = this.coerce(), this.response.push(a10);
          }
          async pipeTo(a10) {
            try {
              await this.readable.pipeTo(a10, { preventClose: true }), this.waitUntil && await this.waitUntil, await a10.close();
            } catch (b10) {
              if (cs(b10)) return void await a10.abort(b10);
              throw b10;
            }
          }
          async pipeToNodeResponse(a10) {
            null !== this.response && "string" != typeof this.response && !bs.Buffer.isBuffer(this.response) && !Array.isArray(this.response) && cu(this.response) ? await (async function(a11, b10, c2, d2) {
              try {
                let { errored: e2, destroyed: f2 } = b10;
                if (e2 || f2) return;
                let g2 = false, h2 = cb(), i2 = false, j2 = () => {
                  i2 && !a11.destroyed && (i2 = false, a11.resume());
                };
                b10.on("drain", j2), b10.once("close", () => {
                  b10.off("drain", j2), a11.destroy(), h2.resolve();
                }), a11.on("data", (c3) => {
                  if ("string" == typeof c3 ? c3 = bs.Buffer.from(c3) : bs.Buffer.isBuffer(c3) || (c3 = bs.Buffer.from(c3.buffer, c3.byteOffset, c3.byteLength)), !g2) {
                    if (g2 = true, "performance" in globalThis && process.env.NEXT_OTEL_PERFORMANCE_PREFIX) {
                      let a12 = null == d2 ? void 0 : d2.snapshot();
                      a12 && performance.measure(`${process.env.NEXT_OTEL_PERFORMANCE_PREFIX}:next-client-component-loading`, { start: a12.clientComponentLoadStart, end: a12.clientComponentLoadStart + a12.clientComponentLoadTimes });
                    }
                    b10.flushHeaders(), bj().trace(aR.startResponse, { spanName: "start response" }, () => void 0);
                  }
                  let e3 = b10.write(c3);
                  "flush" in b10 && "function" == typeof b10.flush && b10.flush(), e3 || (i2 = true, a11.pause());
                }), a11.on("end", async () => {
                  c2 && await c2, b10.writableFinished || b10.end(), h2.resolve();
                }), a11.on("error", (a12) => {
                  cs(a12) || b10.destroy(a12), h2.resolve();
                }), await h2.promise;
              } catch (a12) {
                if (cs(a12)) return;
                throw Error("failed to pipe response", { cause: a12 });
              }
            })(this.response, a10, this.waitUntil, this.metadata.clientComponentLoadTracker) : await (async function(a11, b10, c2, d2) {
              try {
                let e2, { errored: f2, destroyed: g2 } = b10;
                if (f2 || g2) return;
                let h2 = (e2 = new AbortController(), b10.once("close", () => {
                  b10.writableFinished || e2.abort(new cr());
                }), e2), i2 = (function(a12, b11, c3) {
                  let d3 = false, e3 = cb();
                  function f3() {
                    e3.resolve();
                  }
                  a12.on("drain", f3), a12.once("close", () => {
                    a12.off("drain", f3), e3.resolve();
                  });
                  let g3 = cb();
                  return a12.once("finish", () => {
                    g3.resolve();
                  }), new WritableStream({ write: async (b12) => {
                    if (!d3) {
                      if (d3 = true, ct) {
                        let a13 = null == c3 ? void 0 : c3.snapshot();
                        a13 && performance.measure(`${process.env.NEXT_OTEL_PERFORMANCE_PREFIX}:next-client-component-loading`, { start: a13.clientComponentLoadStart, end: a13.clientComponentLoadStart + a13.clientComponentLoadTimes });
                      }
                      a12.flushHeaders(), bj().trace(aR.startResponse, { spanName: "start response" }, () => void 0);
                    }
                    try {
                      let c4 = a12.write(b12);
                      "flush" in a12 && "function" == typeof a12.flush && a12.flush(), c4 || (await e3.promise, e3 = cb());
                    } catch (b13) {
                      throw a12.end(), Error("failed to write chunk to response", { cause: b13 });
                    }
                  }, abort: (b12) => {
                    a12.writableFinished || a12.destroy(b12);
                  }, close: async () => {
                    if (b11 && await b11, !a12.writableFinished) return a12.end(), g3.promise;
                  } });
                })(b10, c2, d2);
                await a11.pipeTo(i2, { signal: h2.signal });
              } catch (a12) {
                if (cs(a12)) return;
                throw Error("failed to pipe response", { cause: a12 });
              }
            })(this.readable, a10, this.waitUntil, this.metadata.clientComponentLoadTracker);
          }
        }
        function cw(a10, b10) {
          if (!a10) return b10;
          let c2 = parseInt(a10, 10);
          return Number.isFinite(c2) && c2 > 0 ? c2 : b10;
        }
        cw(process.env.NEXT_PRIVATE_RESPONSE_CACHE_TTL, 1e4), cw(process.env.NEXT_PRIVATE_RESPONSE_CACHE_MAX_SIZE, 150);
        var cx = a.i(68886);
        let cy = /* @__PURE__ */ new Map(), cz = (a10, b10) => {
          for (let c2 of a10) {
            let a11 = cy.get(c2), d2 = null == a11 ? void 0 : a11.expired;
            if ("number" == typeof d2 && d2 <= performance.timeOrigin + performance.now() && d2 > b10) return true;
          }
          return false;
        }, cA = (a10, b10) => {
          for (let c2 of a10) {
            let a11 = cy.get(c2), d2 = (null == a11 ? void 0 : a11.stale) ?? 0;
            if ("number" == typeof d2 && d2 > b10) return true;
          }
          return false;
        };
        class cB {
          constructor(a10) {
            this.fs = a10, this.tasks = [];
          }
          findOrCreateTask(a10) {
            for (let b11 of this.tasks) if (b11[0] === a10) return b11;
            let b10 = this.fs.mkdir(a10);
            b10.catch(() => {
            });
            let c2 = [a10, b10, []];
            return this.tasks.push(c2), c2;
          }
          append(a10, b10) {
            let c2 = this.findOrCreateTask(cx.default.dirname(a10)), d2 = c2[1].then(() => this.fs.writeFile(a10, b10));
            d2.catch(() => {
            }), c2[2].push(d2);
          }
          wait() {
            return Promise.all(this.tasks.flatMap((a10) => a10[2]));
          }
        }
        function cC(a10) {
          return (null == a10 ? void 0 : a10.length) || 0;
        }
        class cD {
          static #a = this.debug = !!process.env.NEXT_PRIVATE_DEBUG_CACHE;
          static #b = this.seedReads = /* @__PURE__ */ new Map();
          constructor(a10) {
            if (this.fs = a10.fs, this.flushToDisk = a10.flushToDisk, this.serverDistDir = a10.serverDistDir, this.revalidatedTags = a10.revalidatedTags, a10.maxMemoryCacheSize) if (cD.memoryCache) cD.debug && console.log("FileSystemCache: memory store already initialized");
            else {
              var b10;
              cD.debug && console.log("FileSystemCache: using memory store for fetch cache"), b10 = a10.maxMemoryCacheSize, c || (c = new ce(b10, function({ value: a11 }, b11) {
                var c2, d2;
                let e2;
                if (a11) if (a11.kind === b9.REDIRECT) e2 = JSON.stringify(a11.props).length;
                else if (a11.kind === b9.IMAGE) throw Error("invariant image should not be incremental-cache");
                else e2 = a11.kind === b9.FETCH ? JSON.stringify(a11.data || "").length : a11.kind === b9.APP_ROUTE ? a11.body.length : a11.kind === b9.APP_PAGE ? Math.max(1, a11.html.length + cC(a11.rscData) + ((null == (c2 = a11.postponed) ? void 0 : c2.length) || 0) + (function(a12) {
                  if (!a12) return 0;
                  let b12 = 0;
                  for (let [c3, d3] of a12) b12 += c3.length + cC(d3);
                  return b12;
                })(a11.segmentData)) : a11.html.length + ((null == (d2 = JSON.stringify(a11.pageData)) ? void 0 : d2.length) || 0);
                else e2 = 25;
                return b11.length + e2;
              })), cD.memoryCache = c;
            }
            else cD.debug && console.log("FileSystemCache: not using memory store for fetch cache");
          }
          resetRequestCache() {
          }
          getSeedReadState(a10) {
            return cD.seedReads.get(`${this.serverDistDir}:${a10}`);
          }
          beginSeedRead(a10) {
            let b10 = `${this.serverDistDir}:${a10}`, c2 = cD.seedReads.get(b10);
            return c2 || (c2 = { readers: 0, version: 0 }, cD.seedReads.set(b10, c2)), c2.readers++, { stateKey: b10, state: c2, version: c2.version };
          }
          finishSeedRead(a10, b10) {
            b10.readers--, 0 !== b10.readers || b10.promotion || cD.seedReads.delete(a10);
          }
          async revalidateTag(a10, b10) {
            if (a10 = "string" == typeof a10 ? [a10] : a10, cD.debug && console.log("FileSystemCache: revalidateTag", a10, b10), 0 === a10.length) return;
            let c2 = Math.floor(performance.timeOrigin + performance.now());
            for (let d2 of a10) {
              let a11 = cy.get(d2) || {};
              if (b10) {
                let e2 = { ...a11 };
                e2.stale = c2, void 0 !== b10.expire && (e2.expired = c2 + 1e3 * b10.expire), cy.set(d2, e2);
              } else cy.set(d2, { ...a11, expired: c2 });
            }
          }
          async get(...a10) {
            var b10, c2, d2, e2, f2, g2, h2, i2;
            let [j2, k2] = a10, { kind: l2 } = k2, m2 = null == (b10 = cD.memoryCache) ? void 0 : b10.get(j2), n2 = null == (c2 = this.getSeedReadState(j2)) ? void 0 : c2.promotion;
            !m2 && n2 && (await n2, m2 = null == (h2 = cD.memoryCache) ? void 0 : h2.get(j2)), cD.debug && (l2 === ca.FETCH ? console.log("FileSystemCache: get", j2, k2.tags, l2, !!m2) : console.log("FileSystemCache: get", j2, l2, !!m2));
            let o2 = l2 === ca.PAGES || l2 === ca.APP_PAGE || l2 === ca.APP_ROUTE;
            if (!m2 && o2 && j2.startsWith(`/${b5}/`), (null == m2 || null == (d2 = m2.value) ? void 0 : d2.kind) === b9.APP_PAGE || (null == m2 || null == (e2 = m2.value) ? void 0 : e2.kind) === b9.APP_ROUTE || (null == m2 || null == (f2 = m2.value) ? void 0 : f2.kind) === b9.PAGES) {
              let a11 = null == (i2 = m2.value.headers) ? void 0 : i2[u];
              if ("string" == typeof a11) {
                let b11 = a11.split(",");
                if (b11.length > 0 && cz(b11, m2.lastModified)) return cD.debug && console.log("FileSystemCache: expired tags", b11), null;
              }
            } else if ((null == m2 || null == (g2 = m2.value) ? void 0 : g2.kind) === b9.FETCH) {
              let a11 = k2.kind === ca.FETCH ? [...k2.tags || [], ...k2.softTags || []] : [];
              if (a11.some((a12) => this.revalidatedTags.includes(a12))) return cD.debug && console.log("FileSystemCache: was revalidated", a11), null;
              if (cz(a11, m2.lastModified)) return cD.debug && console.log("FileSystemCache: expired tags", a11), null;
            }
            return m2 ?? null;
          }
          async promoteSeed(a10, b10, c2, d2, e2, f2, g2) {
            let h2 = this.fs.writeFileAtomic;
            if (!this.flushToDisk || !h2 || !c2.value) return;
            if (f2.promotion) return void await f2.promotion;
            let i2 = (async () => {
              let e3 = c2.value;
              if (!e3 || f2.version !== g2 || e3.kind !== b9.PAGES && e3.kind !== b9.APP_PAGE && e3.kind !== b9.APP_ROUTE) return;
              let i3 = d2.kind, j2 = this.getFilePath(e3.kind === b9.APP_ROUTE ? `${a10}.body` : `${a10}.html`, i3);
              if (this.fs.existsSync(j2)) return;
              let k2 = this.getFilePath(e3.kind === b9.APP_ROUTE ? `${b10}.body` : `${b10}.html`, i3), l2 = k2.replace(e3.kind === b9.APP_ROUTE ? /\.body$/ : /\.html$/, s), m2 = JSON.parse(await this.fs.readFile(l2, "utf8"));
              m2.routeCacheLastModified = c2.lastModified;
              let n2 = [];
              e3.kind !== b9.PAGES || d2.isFallback ? e3.kind === b9.APP_PAGE && (d2.isFallback || d2.isRoutePPREnabled && null != m2.postponed || n2.push({ path: this.getFilePath(`${a10}${q}`, i3), data: await this.fs.readFile(this.getFilePath(`${b10}${q}`, i3)) }), n2.push(...await Promise.all((m2.segmentPaths ?? []).map(async (c3) => ({ path: this.getFilePath(a10 + o + c3 + p, i3), data: await this.fs.readFile(this.getFilePath(b10 + o + c3 + p, i3)) }))))) : n2.push({ path: this.getFilePath(`${a10}${r}`, i3), data: await this.fs.readFile(this.getFilePath(`${b10}${r}`, i3)) });
              let t2 = new cB(this.fs);
              for (let a11 of n2) t2.append(a11.path, a11.data);
              if (await t2.wait(), f2.version !== g2) return;
              let u2 = j2.replace(e3.kind === b9.APP_ROUTE ? /\.body$/ : /\.html$/, s);
              await this.fs.mkdir(cx.default.dirname(u2)), await this.fs.writeFile(u2, JSON.stringify(m2)), f2.version !== g2 || this.fs.existsSync(j2) || await h2.call(this.fs, j2, await this.fs.readFile(k2));
            })();
            f2.promotion = i2.catch((a11) => {
              cD.debug && console.log("FileSystemCache: failed to promote build seed", a11);
            });
            try {
              await f2.promotion;
            } finally {
              f2.promotion && (f2.promotion = void 0), 0 === f2.readers && cD.seedReads.delete(e2);
            }
          }
          async set(a10, b10, c2) {
            var d2;
            let e2 = c2.fetchCache ? void 0 : c2.cacheControl, f2 = this.getSeedReadState(a10);
            f2 && f2.version++;
            let g2 = Math.floor(performance.timeOrigin + performance.now());
            if (null == (d2 = cD.memoryCache) || d2.set(a10, { value: b10, lastModified: g2, cacheControl: e2 }), cD.debug && console.log("FileSystemCache: set", a10), !this.flushToDisk || !b10) return;
            await (null == f2 ? void 0 : f2.promotion);
            let h2 = new cB(this.fs);
            if (b10.kind === b9.APP_ROUTE) {
              let c3 = this.getFilePath(`${a10}.body`, ca.APP_ROUTE);
              h2.append(c3, b10.body);
              let d3 = { headers: b10.headers, status: b10.status, postponed: void 0, segmentPaths: void 0, prefetchHints: void 0, cacheControl: e2, routeCacheLastModified: g2 };
              h2.append(c3.replace(/\.body$/, s), JSON.stringify(d3, null, 2));
            } else if (b10.kind === b9.PAGES || b10.kind === b9.APP_PAGE) {
              let d3 = b10.kind === b9.APP_PAGE, f3 = this.getFilePath(`${a10}.html`, d3 ? ca.APP_PAGE : ca.PAGES);
              if (h2.append(f3, b10.html), c2.fetchCache || c2.isFallback || c2.isRoutePPREnabled && (b10.kind !== b9.APP_PAGE || null != b10.postponed) || h2.append(this.getFilePath(`${a10}${d3 ? q : r}`, d3 ? ca.APP_PAGE : ca.PAGES), d3 ? b10.rscData : JSON.stringify(b10.pageData)), (null == b10 ? void 0 : b10.kind) === b9.APP_PAGE) {
                let a11;
                if (b10.segmentData) {
                  a11 = [];
                  let c4 = f3.replace(/\.html$/, o);
                  for (let [d4, e3] of b10.segmentData) {
                    a11.push(d4);
                    let b11 = c4 + d4 + p;
                    h2.append(b11, e3);
                  }
                }
                let c3 = { headers: b10.headers, status: b10.status, postponed: b10.postponed, segmentPaths: a11, prefetchHints: void 0, cacheControl: e2, routeCacheLastModified: g2 };
                h2.append(f3.replace(/\.html$/, s), JSON.stringify(c3));
              } else {
                let a11 = { headers: b10.headers, status: b10.status, postponed: void 0, segmentPaths: void 0, prefetchHints: void 0, cacheControl: e2, routeCacheLastModified: g2 };
                h2.append(f3.replace(/\.html$/, s), JSON.stringify(a11));
              }
            } else if (b10.kind === b9.FETCH) {
              let d3 = this.getFilePath(a10, ca.FETCH);
              h2.append(d3, JSON.stringify({ ...b10, tags: c2.fetchCache ? c2.tags : [], lastModified: g2 }));
            }
            await h2.wait();
          }
          getFilePath(a10, b10) {
            let c2;
            switch (b10) {
              case ca.FETCH:
                c2 = cx.default.join(this.serverDistDir, "..", "cache", "fetch-cache");
                break;
              case ca.PAGES:
                c2 = cx.default.join(this.serverDistDir, "pages");
                break;
              case ca.IMAGE:
              case ca.APP_PAGE:
              case ca.APP_ROUTE:
                c2 = cx.default.join(this.serverDistDir, "app");
                break;
              default:
                throw Error(`Unexpected file path kind: ${b10}`);
            }
            (b10 === ca.PAGES || b10 === ca.APP_PAGE || b10 === ca.APP_ROUTE) && a10.startsWith(`/${b5}/`) && (c2 = cx.default.join(this.serverDistDir, "."));
            let d2 = cx.default.join(c2, a10);
            if (!(d2.startsWith(c2 + cx.default.sep) || d2 === c2)) throw Error(`Invalid file path: ${d2}`);
            return d2;
          }
        }
        class cE {
          static #a = this.cacheControls = /* @__PURE__ */ new Map();
          constructor(a10, b10) {
            this.prerenderManifest = a10, this.locales = b10;
          }
          get(a10, b10) {
            let c2 = cE.cacheControls.get(b8(a10, b10));
            if (c2) return c2;
            let d2 = this.prerenderManifest.routes[a10];
            if (d2 && b7(a10, b10, d2, this.locales)) {
              let { initialRevalidateSeconds: a11, initialExpireSeconds: b11 } = d2;
              if (void 0 !== a11) return { revalidate: a11, expire: b11 };
            }
            let e2 = b10.kind === b4.PAGES ? M(a10, this.locales).pathname : a10, f2 = this.prerenderManifest.dynamicRoutes[e2];
            if (f2 && b7(a10, b10, f2, this.locales)) {
              let { fallbackRevalidate: a11, fallbackExpire: b11 } = f2;
              if (void 0 !== a11) return { revalidate: a11, expire: b11 };
            }
          }
          set(a10, b10) {
            cE.cacheControls.set(a10, b10);
          }
          clear() {
            cE.cacheControls.clear();
          }
        }
        function cF(a10) {
          let b10 = "buffer" in a10 ? new Uint8Array(a10.buffer, a10.byteOffset, a10.byteLength) : new Uint8Array(a10), c2 = "";
          for (let a11 of b10) c2 += a11.toString(16).padStart(2, "0");
          return c2;
        }
        async function cG(a10) {
          {
            let b10 = new TextEncoder().encode(a10);
            return cF(await crypto.subtle.digest("SHA-256", b10));
          }
        }
        a.i(67914);
        class cH {
          static #a = this.debug = !!process.env.NEXT_PRIVATE_DEBUG_CACHE;
          constructor({ fs: a10, dev: b10, flushToDisk: c2, minimalMode: d2, serverDistDir: e2, requestHeaders: f2, maxMemoryCacheSize: g2, previewProps: h2, prerenderManifest: i2, fetchCacheKeyPrefix: j2, CurCacheHandler: k2, allowedRevalidateHeaderKeys: l2, locales: n2 }) {
            var o2;
            this.locks = /* @__PURE__ */ new Map(), this.hasCustomCacheHandler = !!k2;
            let p2 = /* @__PURE__ */ Symbol.for("@next/cache-handlers"), q2 = globalThis;
            if (k2) cH.debug && console.log("IncrementalCache: using custom cache handler", k2.name);
            else {
              let b11 = q2[p2];
              (null == b11 ? void 0 : b11.FetchCache) ? (k2 = b11.FetchCache, cH.debug && console.log("IncrementalCache: using global FetchCache cache handler")) : a10 && e2 && (cH.debug && console.log("IncrementalCache: using filesystem cache handler"), k2 = cD);
            }
            process.env.__NEXT_TEST_MAX_ISR_CACHE && (g2 = parseInt(process.env.__NEXT_TEST_MAX_ISR_CACHE, 10)), this.dev = b10, this.disableForTestmode = "true" === process.env.NEXT_PRIVATE_TEST_PROXY, this.minimalMode = d2, this.requestHeaders = f2, this.allowedRevalidateHeaderKeys = l2, this.previewProps = h2, this.prerenderManifest = i2, this.locales = n2, this.cacheControls = new cE(this.prerenderManifest, n2), this.fetchCacheKeyPrefix = j2;
            let r2 = [];
            f2[m] === this.previewProps.previewModeId && (this.isOnDemandRevalidate = true), d2 && (r2 = this.revalidatedTags = (o2 = this.previewProps.previewModeId, "string" == typeof f2[v] && f2["x-next-revalidate-tag-token"] === o2 ? f2[v].split(",") : [])), k2 && (this.cacheHandler = new k2({ dev: b10, fs: a10, flushToDisk: c2, serverDistDir: e2, revalidatedTags: r2, maxMemoryCacheSize: g2, _requestHeaders: f2, fetchCacheKeyPrefix: j2 }));
          }
          calculateRevalidate(a10, b10, c2, d2) {
            if (c2) return Math.floor(performance.timeOrigin + performance.now() - 1e3);
            let e2 = a10 ? a10.revalidate : !d2 && 1;
            return "number" == typeof e2 ? 1e3 * e2 + b10 : e2;
          }
          resetRequestCache() {
            var a10, b10;
            null == (b10 = this.cacheHandler) || null == (a10 = b10.resetRequestCache) || a10.call(b10);
          }
          async lock(a10) {
            for (; ; ) {
              let b11 = this.locks.get(a10);
              if (cH.debug && console.log("IncrementalCache: lock get", a10, !!b11), !b11) break;
              await b11;
            }
            let { resolve: b10, promise: c2 } = cb();
            return cH.debug && console.log("IncrementalCache: successfully locked", a10), this.locks.set(a10, c2), () => {
              b10(), this.locks.delete(a10);
            };
          }
          async revalidateTag(a10, b10) {
            var c2;
            return null == (c2 = this.cacheHandler) ? void 0 : c2.revalidateTag(a10, b10);
          }
          async generateSimpleCacheKey(a10) {
            return cG(JSON.stringify(["v4", this.fetchCacheKeyPrefix || "", a10]));
          }
          async generateCacheKey(a10, b10 = {}) {
            let c2 = [], d2 = new TextEncoder(), e2 = null, f2 = b10.body;
            if (f2) if ("object" == typeof f2 && "byteLength" in f2) c2.push(`bytes:${cF(f2)}`), b10._ogBody = f2;
            else if ("function" == typeof f2.getReader) {
              let a11 = [];
              try {
                await f2.pipeTo(new WritableStream({ write(b11) {
                  a11.push("string" == typeof b11 ? d2.encode(b11) : b11);
                } }));
                let e3 = a11.reduce((a12, b11) => a12 + b11.length, 0), g3 = new Uint8Array(e3), h2 = 0;
                for (let b11 of a11) g3.set(b11, h2), h2 += b11.length;
                c2.push(`bytes:${cF(g3)}`), b10._ogBody = g3;
              } catch (a12) {
                console.error("Problem reading body", a12);
              }
            } else if ("function" == typeof f2.keys) for (let [a11, d3] of (e2 = "[object FormData]" === String(f2) ? "multipart/form-data; boundary=" : "application/x-www-form-urlencoded;charset=UTF-8", b10._ogBody = f2, f2.entries())) c2.push(`key:${a11}`), "string" == typeof d3 ? c2.push(`str:${d3}`) : c2.push("file", d3.name, d3.type, `bytes:${cF(await d3.arrayBuffer())}`);
            else if ("function" == typeof f2.arrayBuffer) {
              let a11 = await f2.arrayBuffer();
              c2.push("blob", f2.type, `bytes:${cF(a11)}`), b10._ogBody = new Blob([a11], { type: f2.type }), e2 = f2.type;
            } else if ("string" == typeof f2) c2.push(`str:${f2}`), b10._ogBody = f2, e2 = "text/plain;charset=UTF-8";
            else throw Error(`Unsupported body type: ${typeof f2}`);
            let g2 = "function" == typeof (b10.headers || {}).keys ? Object.fromEntries(b10.headers) : Object.assign({}, b10.headers);
            for (let a11 of t) a11 in g2 && delete g2[a11];
            return cG(JSON.stringify(["v4", this.fetchCacheKeyPrefix || "", a10, b10.method, e2, g2, b10.mode, b10.redirect, b10.credentials, b10.referrer, b10.referrerPolicy, b10.integrity, b10.cache, c2]));
          }
          async get(a10, b10) {
            var c2, d2, e2, f2, g2, h2, i2;
            let j2, k2;
            if (b10.kind === ca.IMAGE) throw new br("Images must use the image optimizer cache");
            if (b10.kind === ca.FETCH) {
              let c3 = aH.getStore(), d3 = this.isOnDemandRevalidate || (null == c3 ? void 0 : c3.isOnDemandRevalidate), e3 = bo.getStore(), f3 = e3 ? bp(e3) : null;
              if (f3) {
                let d4 = f3.fetch.get(a10);
                if ((null == d4 ? void 0 : d4.kind) === b9.FETCH) {
                  if (![...b10.tags || [], ...b10.softTags || []].some((a11) => {
                    var b11, d5;
                    return (null == (b11 = this.revalidatedTags) ? void 0 : b11.includes(a11)) || (null == c3 || null == (d5 = c3.pendingRevalidatedTags) ? void 0 : d5.some((b12) => b12.tag === a11));
                  })) return cH.debug && console.log("IncrementalCache: rdc:hit", a10), { isStale: false, value: d4 };
                  cH.debug && console.log("IncrementalCache: rdc:revalidated-tag", a10);
                } else cH.debug && console.log("IncrementalCache: rdc:miss", a10);
              } else cH.debug && console.log("IncrementalCache: rdc:no-resume-data");
              if (d3) return null;
            }
            if (this.disableForTestmode || this.dev && (b10.kind !== ca.FETCH || "no-cache" === this.requestHeaders["cache-control"])) return null;
            let l2 = a10, m2 = b10;
            if (b10.kind !== ca.FETCH) {
              let { route: c3, ...d3 } = b10;
              l2 = b8(a10, c3), m2 = d3;
            }
            let n2 = await (null == (c2 = this.cacheHandler) ? void 0 : c2.get(l2, m2));
            if (b10.kind === ca.FETCH) {
              if (!n2) return null;
              if ((null == (e2 = n2.value) ? void 0 : e2.kind) !== b9.FETCH) throw new br(`Expected cached value for cache key ${JSON.stringify(a10)} to be a "FETCH" kind, got ${JSON.stringify(null == (f2 = n2.value) ? void 0 : f2.kind)} instead.`);
              let c3 = aH.getStore(), d3 = [...b10.tags || [], ...b10.softTags || []];
              if (d3.some((a11) => {
                var b11, d4;
                return (null == (b11 = this.revalidatedTags) ? void 0 : b11.includes(a11)) || (null == c3 || null == (d4 = c3.pendingRevalidatedTags) ? void 0 : d4.some((b12) => b12.tag === a11));
              })) return cH.debug && console.log("IncrementalCache: expired tag", a10), null;
              let g3 = bo.getStore();
              if (g3) {
                let b11 = bp(g3);
                (null == b11 ? void 0 : b11.mutable) && (cH.debug && console.log("IncrementalCache: rdc:set", a10), b11.fetch.set(a10, n2.value));
              }
              let h3 = b10.revalidate || n2.value.revalidate, i3 = (performance.timeOrigin + performance.now() - (n2.lastModified || 0)) / 1e3 > h3, j3 = n2.value.data;
              return cz(d3, n2.lastModified) ? null : (cA(d3, n2.lastModified) && (i3 = true), { isStale: i3, value: { kind: b9.FETCH, data: j3, revalidate: h3 } });
            }
            if ((null == n2 || null == (d2 = n2.value) ? void 0 : d2.kind) === b9.FETCH) throw new br(`Expected cached value for cache key ${JSON.stringify(a10)} not to be a ${JSON.stringify(b10.kind)} kind, got "FETCH" instead.`);
            let o2 = null, { isFallback: p2 } = b10, q2 = this.cacheControls.get(a10, b10.route);
            if ((null == n2 ? void 0 : n2.cacheControl) && (q2 = n2.cacheControl, this.cacheControls.set(l2, q2)), (null == n2 ? void 0 : n2.lastModified) === -1) j2 = -1, k2 = -31536e6;
            else {
              let a11 = performance.timeOrigin + performance.now(), c3 = (null == n2 ? void 0 : n2.lastModified) || a11;
              k2 = this.calculateRevalidate(q2, c3, this.dev ?? false, b10.isFallback);
              let d3 = "number" == typeof (null == q2 ? void 0 : q2.expire) ? 1e3 * q2.expire + c3 : void 0;
              if (void 0 !== d3 && d3 < a11) j2 = -1;
              else if (void 0 === (j2 = false !== k2 && k2 < a11 || void 0) && ((null == n2 || null == (g2 = n2.value) ? void 0 : g2.kind) === b9.APP_PAGE || (null == n2 || null == (h2 = n2.value) ? void 0 : h2.kind) === b9.APP_ROUTE)) {
                let a12 = null == (i2 = n2.value.headers) ? void 0 : i2[u];
                if ("string" == typeof a12) {
                  let b11 = a12.split(",");
                  b11.length > 0 && (cz(b11, c3) ? j2 = -1 : cA(b11, c3) && (j2 = true));
                }
              }
            }
            return n2 && (o2 = { isStale: j2, cacheControl: q2, revalidateAfter: k2, value: n2.value, isFallback: p2 }), !n2 && this.prerenderManifest.notFoundRoutes.includes(a10) && b7(a10, b10.route, this.prerenderManifest.routes[a10], this.locales) && (o2 = { isStale: j2, value: null, cacheControl: q2, revalidateAfter: k2, isFallback: p2 }, this.set(a10, o2.value, { ...b10, cacheControl: q2 })), o2;
          }
          async set(a10, b10, c2) {
            if ("kind" in c2 && c2.kind === ca.IMAGE) throw new br("Images must use the image optimizer cache");
            if ((null == b10 ? void 0 : b10.kind) === b9.FETCH) {
              let c3 = bo.getStore(), d3 = c3 ? bp(c3) : null;
              (null == d3 ? void 0 : d3.mutable) && (cH.debug && console.log("IncrementalCache: rdc:set", a10), d3.fetch.set(a10, b10));
            }
            if (this.disableForTestmode || this.dev && !c2.fetchCache) return;
            let d2 = a10, e2 = c2;
            if (!c2.fetchCache) {
              let { route: b11, ...f3 } = c2;
              if (!b11) throw new br("Response cache requires a source route");
              d2 = b8(a10, b11), e2 = f3;
            }
            let f2 = JSON.stringify(b10).length;
            if (c2.fetchCache && f2 > 2097152 && !this.hasCustomCacheHandler && !c2.isImplicitBuildTimeCache) {
              let b11 = `Failed to set Next.js data cache for ${c2.fetchUrl || a10}, items over 2MB can not be cached (${f2} bytes)`;
              if (this.dev) throw Error(b11);
              console.warn(b11);
              return;
            }
            try {
              var g2;
              !c2.fetchCache && c2.cacheControl && this.cacheControls.set(d2, c2.cacheControl), await (null == (g2 = this.cacheHandler) ? void 0 : g2.set(d2, b10, e2));
            } catch (b11) {
              console.warn("Failed to update prerender cache for", a10, b11);
            }
          }
        }
        a.i(64445);
        var cI = ((ak = {})[ak.Before = 1] = "Before", ak[ak.ShellStatic = 10] = "ShellStatic", ak[ak.PrefetchStatic_prefetchApi = 11] = "PrefetchStatic_prefetchApi", ak[ak.PrefetchStatic = 12] = "PrefetchStatic", ak[ak.NavigationStatic = 13] = "NavigationStatic", ak[ak.ShellRuntime = 20] = "ShellRuntime", ak[ak.PrefetchRuntime_prefetchApi = 21] = "PrefetchRuntime_prefetchApi", ak[ak.PrefetchRuntime = 22] = "PrefetchRuntime", ak[ak.NavigationRuntime = 23] = "NavigationRuntime", ak[ak.Dynamic = 30] = "Dynamic", ak[ak.Abandoned = 40] = "Abandoned", ak);
        function cJ() {
        }
        /* @__PURE__ */ new WeakMap(), process.env.NEXT_PRIVATE_DEBUG_RUNTIME_DATA, process.env.NEXT_PRIVATE_DEBUG_RUNTIME_DATA;
        class cK extends Promise {
          #c;
          static get [Symbol.species]() {
            return Promise;
          }
          static from(a10, b10) {
            let c2 = new cK(a10.then.bind(a10));
            return c2.#c = b10, Promise.prototype.then.call(c2, void 0, cJ), c2;
          }
          then(a10, b10) {
            let c2 = this.#c;
            if (c2) try {
              c2();
            } catch (a11) {
              console.error(a11);
            }
            return Promise.prototype.then.call(this, a10, b10);
          }
          constructor(...a10) {
            super(...a10), this.#c = null;
          }
        }
        cI.ShellRuntime, cI.PrefetchStatic_prefetchApi, cI.PrefetchRuntime_prefetchApi, cI.PrefetchStatic, cI.PrefetchRuntime, cI.PrefetchRuntime, aF("action-async-storage");
        let cL = ["/dashboard", "/clients", "/settings"], cM = ["/login", "/signup"];
        a.s(["config", 0, { matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)"] }, "middleware", 0, async function(a10) {
          return await (async function(a11) {
            let { pathname: b10 } = a11.nextUrl, c2 = !!a11.cookies.get("okclient_session")?.value;
            if (!c2 && cL.some((a12) => b10.startsWith(a12))) {
              let b11 = a11.nextUrl.clone();
              return b11.pathname = "/login", at.redirect(b11);
            }
            if (c2 && cM.some((a12) => b10.startsWith(a12))) {
              let b11 = a11.nextUrl.clone();
              return b11.pathname = "/dashboard", at.redirect(b11);
            }
            return at.next({ request: a11 });
          })(a10);
        }], 96592);
        let cN = { ...a.i(96592) }, cO = "/middleware", cP = cN.middleware || cN.default;
        if ("function" != typeof cP) throw new class extends Error {
          constructor(a10) {
            super(a10), this.stack = "";
          }
        }(`The Middleware file "${cO}" must export a function named \`middleware\` or a default function.`);
        let cQ = async (b10) => {
          let c2, d2;
          try {
            return await (async function(b11) {
              var c3, d3, e2, f2, g2, i2, j2;
              let k2, l2, m2, n2, o2, p2, q2;
              !(function() {
                if (!b$ && (b$ = true, "true" === process.env.NEXT_PRIVATE_TEST_PROXY)) {
                  let { interceptTestApis: b12, wrapRequestHandler: c4 } = a.r(94165);
                  b12(), bZ = c4(bZ);
                }
              })(), await h();
              let r2 = b11.skipProxyUrlNormalize ?? void 0, s2 = void 0 !== globalThis.__BUILD_MANIFEST;
              b11.request.url = b11.request.url.replace(/\.rsc($|\?)/, "$1");
              let t2 = b11.bypassNextUrl ? new URL(b11.request.url) : new R(b11.request.url, { headers: b11.request.headers, nextConfig: b11.request.nextConfig });
              for (let a10 of [...t2.searchParams.keys()]) {
                let b12 = t2.searchParams.getAll(a10), c4 = (function(a11) {
                  for (let b13 of ["nxtP", "nxtI"]) if (a11 !== b13 && a11.startsWith(b13)) return a11.substring(b13.length);
                  return null;
                })(a10);
                if (c4) {
                  for (let a11 of (t2.searchParams.delete(c4), b12)) t2.searchParams.append(c4, a11);
                  t2.searchParams.delete(a10);
                }
              }
              let u2 = process.env.__NEXT_BUILD_ID || "";
              "buildId" in t2 && (u2 = t2.buildId || "", t2.buildId = "");
              let v2 = (function(a10) {
                let b12 = new Headers();
                for (let [c4, d4] of Object.entries(a10)) for (let a11 of Array.isArray(d4) ? d4 : [d4]) void 0 !== a11 && ("number" == typeof a11 && (a11 = a11.toString()), b12.append(c4, a11));
                return b12;
              })(b11.request.headers), x2 = v2.has("x-nextjs-data"), y2 = "1" === v2.get("rsc");
              x2 && "/index" === t2.pathname && (t2.pathname = "/");
              let z2 = /* @__PURE__ */ new Map();
              if (!s2 && !r2) for (let a10 of aw) {
                let b12 = v2.get(a10);
                null !== b12 && (z2.set(a10, b12), v2.delete(a10));
              }
              let A2 = r2 ? new URL(b11.request.url) : t2, B2 = A2.searchParams.get(ax), C2 = new bX({ page: b11.page, input: r2 ? A2.toString() : ((p2 = (o2 = "string" == typeof A2) ? new URL(A2) : A2).searchParams.delete(ax), o2 ? p2.toString() : p2).toString(), init: { body: b11.request.body, headers: v2, method: b11.request.method, nextConfig: b11.request.nextConfig, signal: b11.request.signal } });
              b11.skipProxyUrlNormalize && Object.defineProperty(C2, "url", { value: A2.toString() }), b11.request.requestMeta && (g2 = b11.request.requestMeta, C2[bV] = g2), x2 && Object.defineProperty(C2, "__isData", { enumerable: false, value: true }), !globalThis.__incrementalCacheShared && b11.IncrementalCache && (globalThis.__incrementalCache = new b11.IncrementalCache({ CurCacheHandler: b11.incrementalCacheHandler, minimalMode: true, fetchCacheKeyPrefix: "", dev: false, requestHeaders: b11.request.headers, previewProps: bQ(), prerenderManifest: { version: -1, routes: {}, dynamicRoutes: {}, notFoundRoutes: [], preview: bQ() } }));
              let E2 = b11.request.waitUntil ?? (null == (q2 = globalThis[bR], c3 = null == q2 ? void 0 : q2.get()) ? void 0 : c3.waitUntil), G2 = new F({ request: C2, page: b11.page, context: E2 ? { waitUntil: E2 } : void 0 }), H2 = "/middleware" === (i2 = b11.page) || "/src/middleware" === i2 || "/proxy" === i2 || "/src/proxy" === i2;
              if ((k2 = await bZ(C2, () => {
                if (H2) {
                  let a10 = G2.waitUntil.bind(G2), c4 = new bK(), d4 = bj(), e3 = () => {
                    let e4 = new Headers(C2.headers);
                    return (m2 = (function(a11, b12) {
                      if (!b12) return;
                      let c5 = a11.get("traceparent"), d5 = bN(c5);
                      if (c5 && d5 && d5 === bN(b12.traceparent)) {
                        let b13 = a11.get("tracestate");
                        return b13 ? { traceparent: c5, tracestate: b13 } : { traceparent: c5, tracestate: void 0 };
                      }
                      return b12;
                    })(e4, d4.getTraceContextHeaders())) && (n2 = e4), d4.trace(a0.execute, { spanName: `middleware ${C2.method}`, startTime: b11.emitInstrumentationSpans ? b11.requestStartTime : void 0, attributes: { "http.target": C2.nextUrl.pathname, "http.method": C2.method } }, async () => {
                      null == b11.emitInstrumentationSpans || b11.emitInstrumentationSpans.call(b11);
                      try {
                        var d5, e5, f3, g3, h2, i3;
                        let j3 = bQ(), k3 = await (async function(a11) {
                          let b12 = /* @__PURE__ */ new Set();
                          for (let a12 of (() => {
                            let a13 = ["/layout"];
                            if ("/".startsWith("/")) {
                              let b13 = "/".indexOf("/", 1);
                              for (; ; ) {
                                -1 === b13 && (b13 = 1);
                                let c6 = "/".slice(0, b13);
                                if (c6 && (c6.endsWith("/page") || c6.endsWith("/route") || (c6 = `${c6}${!c6.endsWith("/") ? "/" : ""}layout`), a13.push(c6)), 1 === b13) break;
                                b13 = "/".indexOf("/", b13 + 1);
                              }
                            }
                            return a13;
                          })()) a12 = bU(`${w}${a12}`), b12.add(a12);
                          if (a11 && 1) {
                            let c6 = bU(`${w}${a11}`);
                            b12.add(c6);
                          }
                          b12.has(`${w}/`) && b12.add(`${w}/index`), b12.has(`${w}/index`) && b12.add(`${w}/`);
                          let c5 = Array.from(b12);
                          return { tags: c5, expirationsByCacheKind: (function(a12) {
                            let b13 = /* @__PURE__ */ new Map(), c6 = bB();
                            if (c6) for (let [d6, e6] of c6) "getExpiration" in e6 && b13.set(d6, bJ(async () => e6.getExpiration(a12)));
                            return b13;
                          })(c5) };
                        })(C2.nextUrl.pathname), m3 = (f3 = C2.nextUrl, g3 = (a11) => {
                          l2 = a11;
                        }, h2 = void 0, (function(a11) {
                          let { phase: b12, headers: c5, onUpdateCookies: d6, url: e6, rootParams: f4, implicitTags: g4, resumeDataCache: h3, previewProps: i4, isHmrRefresh: j4, serverComponentsHmrCache: k4, hmrRefreshHash: l3, stagedFallbackParams: m4 } = a11, n4 = {};
                          return { type: "request", phase: b12, implicitTags: g4, url: { pathname: e6.pathname, search: e6.search ?? "" }, rootParams: f4, get headers() {
                            return n4.headers || (n4.headers = aB.seal(aB.from(c5), bm)), n4.headers;
                          }, get cookies() {
                            if (!n4.cookies) {
                              let a12 = new am.RequestCookies(aB.from(c5));
                              bn(c5, a12), n4.cookies = aJ.seal(a12);
                            }
                            return n4.cookies;
                          }, set cookies(a12) {
                            n4.cookies = a12;
                          }, get mutableCookies() {
                            if (!n4.mutableCookies) {
                              let a12, b13 = (a12 = new am.RequestCookies(aB.from(c5)), aL.wrap(a12, d6));
                              bn(c5, b13), n4.mutableCookies = b13;
                            }
                            return n4.mutableCookies;
                          }, get userspaceMutableCookies() {
                            if (!n4.userspaceMutableCookies) {
                              var a12;
                              let b13;
                              a12 = this, n4.userspaceMutableCookies = b13 = new Proxy(a12.mutableCookies, { get(c6, d7, e7) {
                                switch (d7) {
                                  case "delete":
                                    return function(...d8) {
                                      return aM(a12, "cookies().delete"), c6.delete(...d8), b13;
                                    };
                                  case "set":
                                    return function(...d8) {
                                      return aM(a12, "cookies().set"), c6.set(...d8), b13;
                                    };
                                  default:
                                    return ap.get(c6, d7, e7);
                                }
                              } });
                            }
                            return n4.userspaceMutableCookies;
                          }, get draftMode() {
                            return n4.draftMode || (n4.draftMode = new bl(i4, c5, this.cookies, this.mutableCookies)), n4.draftMode;
                          }, resumeDataCache: h3 ?? null, isHmrRefresh: j4, serverComponentsHmrCache: k4 || globalThis.__serverComponentsHmrCache, hmrRefreshHash: l3, stagedFallbackParams: m4, usedDynamic: false };
                        })({ phase: "action", headers: C2.headers, onUpdateCookies: g3, url: f3, rootParams: {}, implicitTags: k3, resumeDataCache: null, previewProps: j3, isHmrRefresh: false, serverComponentsHmrCache: void 0, hmrRefreshHash: h2, stagedFallbackParams: null })), n3 = (i3 = { page: "/", renderOpts: { cacheLifeProfiles: bW, staticPageGenerationTimeout: 0, cacheComponents: false, validationLevel: "warning", experimental: { isRoutePPREnabled: false, authInterrupts: !!(null == (e5 = b11.request.nextConfig) || null == (d5 = e5.experimental) ? void 0 : d5.authInterrupts), useCacheTimeout: 0, durableUseCacheEntries: false }, waitUntil: a10, onClose: c4.onClose.bind(c4), onAfterTaskError: void 0 }, isPrefetchRequest: "1" === C2.headers.get(av), buildId: u2 ?? "", deploymentId: false, previouslyRevalidatedTags: [] }, (function({ page: a11, renderOpts: b12, isPrefetchRequest: c5, buildId: d6, deploymentId: e6, previouslyRevalidatedTags: f4, nonce: g4 }, h3) {
                          let i4 = { page: a11, route: az(a11), incrementalCache: b12.incrementalCache || globalThis.__incrementalCache, cacheLifeProfiles: b12.cacheLifeProfiles, useCacheTimeout: b12.experimental.useCacheTimeout, durableUseCacheEntries: b12.experimental.durableUseCacheEntries, staticPageGenerationTimeout: b12.staticPageGenerationTimeout, isBuildTimePrerendering: b12.isBuildTimePrerendering, fetchCache: b12.fetchCache, isOnDemandRevalidate: b12.isOnDemandRevalidate, requestId: void 0, htmlRequestId: void 0, isDraftMode: b12.isDraftMode, isPrefetchRequest: c5, buildId: d6, deploymentId: e6, reactLoadableManifest: (null == b12 ? void 0 : b12.reactLoadableManifest) || {}, assetPrefix: (null == b12 ? void 0 : b12.assetPrefix) || "", nonce: g4, afterContext: (function(a12) {
                            let { waitUntil: b13, onClose: c6, onAfterTaskError: d7 } = a12;
                            return new bH({ waitUntil: b13, onClose: c6, onTaskError: d7 });
                          })(b12), cacheComponentsEnabled: b12.cacheComponents, validationLevel: b12.validationLevel, previouslyRevalidatedTags: f4, requestStartTime: performance.timeOrigin + performance.now(), refreshTagsByCacheKind: (function() {
                            let a12 = /* @__PURE__ */ new Map(), b13 = bB();
                            if (b13) for (let [c6, d7] of b13) "refreshTags" in d7 && a12.set(c6, bJ(async () => d7.refreshTags()));
                            return a12;
                          })(), runInCleanSnapshot: aE ? aE.snapshot() : function(a12, ...b13) {
                            return a12(...b13);
                          }, shouldTrackFetchMetrics: h3, clientComponentLoadTracker: void 0, reactServerErrorsByDigest: /* @__PURE__ */ new Map() };
                          return b12.store = i4, i4;
                        })(i3, false));
                        return await aH.run(n3, () => bo.run(m3, b11.handler, C2, G2));
                      } finally {
                        setTimeout(() => {
                          c4.dispatchClose();
                        }, 0);
                      }
                    });
                  };
                  return d4.isOpenTelemetryEnabled() && !d4.hasActiveSpanContext() ? d4.trace(a1.request, { spanName: C2.method, kind: bb.SERVER, startTime: b11.requestStartTime, attributes: { "http.target": C2.nextUrl.pathname, "http.method": C2.method } }, e3) : e3();
                }
                return b11.handler(C2, G2);
              })) && !(k2 instanceof Response)) throw TypeError("Expected an instance of Response to be returned");
              k2 && !H2 && k2.headers.has("x-middleware-set-cookie") && (k2 = new Response(k2.body, k2)).headers.delete("x-middleware-set-cookie"), k2 && l2 && k2.headers.set("set-cookie", l2);
              let I2 = null == k2 ? void 0 : k2.headers.get("x-middleware-rewrite"), J2 = false;
              if (k2 && I2 && (y2 || !s2)) {
                let a10 = new R(I2, { forceLocale: true, headers: b11.request.headers, nextConfig: b11.request.nextConfig });
                r2 || s2 || a10.host !== C2.nextUrl.host || (a10.buildId = u2 || a10.buildId, J2 = !!(a10.locale && !N(new URL(I2).pathname, { nextConfig: b11.request.nextConfig, parseData: true }).locale), k2.headers.set("x-middleware-rewrite", String(a10)));
                let { url: c4, isRelative: g3 } = au(a10.toString(), t2.toString());
                !s2 && x2 && k2.headers.set("x-nextjs-rewrite", c4);
                let h2 = !g3 && (null == (f2 = b11.request.nextConfig) || null == (e2 = f2.experimental) || null == (d3 = e2.clientParamParsingOrigins) ? void 0 : d3.some((b12) => new RegExp(b12).test(a10.origin)));
                y2 && (g3 || h2) && (t2.pathname !== a10.pathname && k2.headers.set("x-nextjs-rewritten-path", a10.pathname), t2.search !== a10.search && k2.headers.set("x-nextjs-rewritten-query", a10.search.slice(1)));
              }
              if (k2 && I2 && y2 && B2) {
                let a10 = new URL(I2);
                a10.searchParams.has(ax) || (a10.searchParams.set(ax, B2), k2.headers.set("x-middleware-rewrite", a10.toString()), J2 = false);
              }
              let K2 = null == k2 ? void 0 : k2.headers.get("Location");
              if (k2 && K2 && !s2) {
                let a10 = new R(K2, { forceLocale: false, headers: b11.request.headers, nextConfig: b11.request.nextConfig });
                k2 = new Response(k2.body, k2), r2 || a10.host !== t2.host || (a10.buildId = u2 || a10.buildId, k2.headers.set("Location", au(a10, t2).url)), x2 && (k2.headers.delete("Location"), k2.headers.set("x-nextjs-redirect", (j2 = a10.toString(), au(j2, t2.toString()).url)));
              }
              let L2 = k2 || at.next();
              n2 && (function(a10, b12, c4) {
                if (!c4 || !a10.has("x-middleware-next") && !a10.has("x-middleware-rewrite")) return;
                let d4 = a10.get(bL);
                if (!d4) {
                  if (b12.get("traceparent") === c4.traceparent && b12.get("tracestate") === (c4.tracestate ?? null)) return;
                  let d5 = [];
                  for (let [c5, e4] of b12) bO(c5) || (a10.set(bM + c5, e4), d5.push(c5));
                  bP(a10, d5, c4);
                  return;
                }
                let e3 = d4.split(",").map((a11) => a11.trim()).filter(Boolean);
                e3.includes("traceparent") && a10.get(bM + "traceparent") !== b12.get("traceparent") || bP(a10, e3.filter((a11) => !bO(a11)), c4);
              })(L2.headers, n2, m2);
              let M2 = L2.headers.get("x-middleware-override-headers"), O2 = [];
              if (M2) {
                for (let [a10, b12] of z2) L2.headers.set(`x-middleware-request-${a10}`, b12), O2.push(a10);
                O2.length > 0 && L2.headers.set("x-middleware-override-headers", M2 + "," + O2.join(","));
              }
              return { response: L2, waitUntil: ("internal" === G2[D].kind ? Promise.all(G2[D].promises).then(() => {
              }) : void 0) ?? Promise.resolve(), fetchMetrics: C2.fetchMetrics, rewriteLocaleWasInferred: J2 };
            })({ ...b10, IncrementalCache: cH, incrementalCacheHandler: null, page: cO, handler: async (...a10) => {
              try {
                return await cP(...a10);
              } catch (f2) {
                let b11 = a10[0], c3 = new URL(b11.url), d3 = c3.pathname + c3.search;
                throw await (async function(...a11) {
                  let b12 = await e();
                  try {
                    var c4;
                    await (null == b12 || null == (c4 = b12.onRequestError) ? void 0 : c4.call(b12, ...a11));
                  } catch (a12) {
                    console.error("Error in instrumentation.onRequestError:", a12);
                  }
                })(f2, { path: d3, method: b11.method, headers: Object.fromEntries(b11.headers.entries()) }, { routerKind: "Pages Router", routePath: "/proxy", routeType: "proxy", revalidateReason: void 0 }), f2;
              }
            }, emitInstrumentationSpans: c2, requestStartTime: d2 });
          } catch (a10) {
            try {
              null == c2 || c2();
            } catch {
            }
            throw a10;
          }
        };
        a.s(["default", 0, cQ, "handler", 0, async function(a10, b10) {
          let c2 = await cQ({ request: { url: a10.url, method: a10.method, headers: z(a10.headers), nextConfig: { basePath: "", i18n: "", trailingSlash: false, experimental: { cacheLife: { default: { stale: 300, revalidate: 900, expire: 4294967294 }, seconds: { stale: 30, revalidate: 1, expire: 60 }, minutes: { stale: 300, revalidate: 60, expire: 3600 }, hours: { stale: 300, revalidate: 3600, expire: 86400 }, days: { stale: 300, revalidate: 86400, expire: 604800 }, weeks: { stale: 300, revalidate: 604800, expire: 2592e3 }, max: { stale: 300, revalidate: 2592e3, expire: 31536e3 } }, authInterrupts: false, clientParamParsingOrigins: [] } }, page: { name: cO }, body: "GET" !== a10.method && "HEAD" !== a10.method ? a10.body ?? void 0 : void 0, waitUntil: b10.waitUntil, requestMeta: b10.requestMeta, signal: b10.signal || new AbortController().signal } });
          return null == b10.waitUntil || b10.waitUntil.call(b10, c2.waitUntil), c2.response;
        }], 58217);
      }, 25085, (a, b, c) => {
        Object.defineProperty(c, "__esModule", { value: true });
        var d = { getTestReqInfo: function() {
          return i;
        }, withRequest: function() {
          return h;
        } };
        for (var e in d) Object.defineProperty(c, e, { enumerable: true, get: d[e] });
        let f = new (a.r(78500)).AsyncLocalStorage();
        function g(a2, b2) {
          let c2 = b2.header(a2, "next-test-proxy-port");
          if (!c2) return;
          let d2 = b2.url(a2);
          return { url: d2, proxyPort: Number(c2), testData: b2.header(a2, "next-test-data") || "" };
        }
        function h(a2, b2, c2) {
          let d2 = g(a2, b2);
          return d2 ? f.run(d2, c2) : c2();
        }
        function i(a2, b2) {
          let c2 = f.getStore();
          return c2 || (a2 && b2 ? g(a2, b2) : void 0);
        }
      }, 28325, (a, b, c) => {
        var d = a.i(51615);
        Object.defineProperty(c, "__esModule", { value: true });
        var e = { handleProxyFetch: function() {
          return i;
        }, interceptFetch: function() {
          return j;
        }, reader: function() {
          return h;
        } };
        for (var f in e) Object.defineProperty(c, f, { enumerable: true, get: e[f] });
        let g = a.r(25085), h = { url: (a2) => a2.url, header: (a2, b2) => a2.headers.get(b2) };
        async function i(a2, b2) {
          let c2 = (0, g.getTestReqInfo)(b2, h);
          if (!c2) return null;
          let { testData: e2, proxyPort: f2 } = c2, i2 = await (async function(a3, b3) {
            let { url: c3, method: e3, headers: f3, body: g2, cache: h2, credentials: i3, integrity: j3, mode: k2, redirect: l2, referrer: m, referrerPolicy: n } = b3;
            return { testData: a3, api: "fetch", request: { url: c3, method: e3, headers: [...Array.from(f3), ["next-test-stack", (function() {
              let a4 = (Error().stack ?? "").split("\n");
              for (let b4 = 1; b4 < a4.length; b4++) if (a4[b4].length > 0) {
                a4 = a4.slice(b4);
                break;
              }
              return (a4 = (a4 = (a4 = a4.filter((a5) => !a5.includes("/next/dist/"))).slice(0, 5)).map((a5) => a5.replace("webpack-internal:///(rsc)/", "").trim())).join("    ");
            })()]], body: g2 ? d.Buffer.from(await b3.arrayBuffer()).toString("base64") : null, cache: h2, credentials: i3, integrity: j3, mode: k2, redirect: l2, referrer: m, referrerPolicy: n } };
          })(e2, b2), j2 = await a2(`http://localhost:${f2}`, { method: "POST", body: JSON.stringify(i2), headers: { "next-test-internal": "1" }, next: { internal: true } });
          if (!j2.ok) throw Error(`Proxy request failed: ${j2.status}`);
          let k = await j2.json(), { api: l } = k;
          switch (l) {
            case "continue":
              return null;
            case "abort":
            case "unhandled":
              throw Error(`Proxy request aborted [${b2.method} ${b2.url}]`);
            case "fetch":
              return (function(a3) {
                let { status: b3, headers: c3, body: e3 } = a3.response;
                return new Response(e3 ? d.Buffer.from(e3, "base64") : null, { status: b3, headers: new Headers(c3) });
              })(k);
            default:
              return l;
          }
        }
        function j(b2) {
          return a.g.fetch = async function(a2, c2) {
            var d2;
            if (null == c2 || null == (d2 = c2.next) ? void 0 : d2.internal) return b2(a2, c2);
            let e2 = new Request(a2, c2);
            return await i(b2, e2) ?? (e2.headers.set("next-test-internal", "1"), b2(e2));
          }, () => {
            a.g.fetch = b2;
          };
        }
      }, 94165, (a, b, c) => {
        Object.defineProperty(c, "__esModule", { value: true });
        var d = { interceptTestApis: function() {
          return h;
        }, wrapRequestHandler: function() {
          return i;
        } };
        for (var e in d) Object.defineProperty(c, e, { enumerable: true, get: d[e] });
        let f = a.r(25085), g = a.r(28325);
        function h() {
          return (0, g.interceptFetch)(a.g.fetch);
        }
        function i(a2) {
          return (b2, c2) => (0, f.withRequest)(b2, g.reader, () => a2(b2, c2));
        }
      }];
    })(), 78500, (a, b, c) => {
      b.exports = a.x("node:async_hooks", () => (init_node_async_hooks(), __toCommonJS(node_async_hooks_exports)));
    }, 51615, (a, b, c) => {
      b.exports = a.x("node:buffer", () => (init_node_buffer(), __toCommonJS(node_buffer_exports)));
    }, 59110, (a, b, c) => {
      (() => {
        "use strict";
        let c2, d, e, f, g;
        var h, i, j, k, l, m, n, o, p, q, r, s, t, u, v, w, x = { 912: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.ContextAPI = void 0;
          let d2 = c3(108), e2 = c3(221), f2 = c3(44), g2 = "context", h2 = new d2.NoopContextManager();
          b2.ContextAPI = class a3 {
            static getInstance() {
              return this._instance || (this._instance = new a3()), this._instance;
            }
            setGlobalContextManager(a4) {
              return (0, e2.registerGlobal)(g2, a4, f2.DiagAPI.instance());
            }
            active() {
              return this._getContextManager().active();
            }
            with(a4, b3, c4, ...d3) {
              return this._getContextManager().with(a4, b3, c4, ...d3);
            }
            bind(a4, b3) {
              return this._getContextManager().bind(a4, b3);
            }
            _getContextManager() {
              return (0, e2.getGlobal)(g2) || h2;
            }
            disable() {
              this._getContextManager().disable(), (0, e2.unregisterGlobal)(g2, f2.DiagAPI.instance());
            }
          };
        }, 44: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.DiagAPI = void 0;
          let d2 = c3(757), e2 = c3(412), f2 = c3(711), g2 = c3(221);
          b2.DiagAPI = class a3 {
            constructor() {
              function a4(a5) {
                return function(...b4) {
                  let c4 = (0, g2.getGlobal)("diag");
                  if (c4) return c4[a5](...b4);
                };
              }
              let b3 = this;
              b3.setLogger = (a5, c4 = { logLevel: f2.DiagLogLevel.INFO }) => {
                var d3, h2, i2;
                if (a5 === b3) {
                  let a6 = Error("Cannot use diag as the logger for itself. Please use a DiagLogger implementation like ConsoleDiagLogger or a custom implementation");
                  return b3.error(null != (d3 = a6.stack) ? d3 : a6.message), false;
                }
                "number" == typeof c4 && (c4 = { logLevel: c4 });
                let j2 = (0, g2.getGlobal)("diag"), k2 = (0, e2.createLogLevelDiagLogger)(null != (h2 = c4.logLevel) ? h2 : f2.DiagLogLevel.INFO, a5);
                if (j2 && !c4.suppressOverrideMessage) {
                  let a6 = null != (i2 = Error().stack) ? i2 : "<failed to generate stacktrace>";
                  j2.warn(`Current logger will be overwritten from ${a6}`), k2.warn(`Current logger will overwrite one already registered from ${a6}`);
                }
                return (0, g2.registerGlobal)("diag", k2, b3, true);
              }, b3.disable = () => {
                (0, g2.unregisterGlobal)("diag", b3);
              }, b3.createComponentLogger = (a5) => new d2.DiagComponentLogger(a5), b3.verbose = a4("verbose"), b3.debug = a4("debug"), b3.info = a4("info"), b3.warn = a4("warn"), b3.error = a4("error");
            }
            static instance() {
              return this._instance || (this._instance = new a3()), this._instance;
            }
          };
        }, 262: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.MetricsAPI = void 0;
          let d2 = c3(586), e2 = c3(221), f2 = c3(44), g2 = "metrics";
          b2.MetricsAPI = class a3 {
            static getInstance() {
              return this._instance || (this._instance = new a3()), this._instance;
            }
            setGlobalMeterProvider(a4) {
              return (0, e2.registerGlobal)(g2, a4, f2.DiagAPI.instance());
            }
            getMeterProvider() {
              return (0, e2.getGlobal)(g2) || d2.NOOP_METER_PROVIDER;
            }
            getMeter(a4, b3, c4) {
              return this.getMeterProvider().getMeter(a4, b3, c4);
            }
            disable() {
              (0, e2.unregisterGlobal)(g2, f2.DiagAPI.instance());
            }
          };
        }, 25: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.PropagationAPI = void 0;
          let d2 = c3(221), e2 = c3(19), f2 = c3(92), g2 = c3(398), h2 = c3(504), i2 = c3(44), j2 = "propagation", k2 = new e2.NoopTextMapPropagator();
          b2.PropagationAPI = class a3 {
            constructor() {
              this.createBaggage = h2.createBaggage, this.getBaggage = g2.getBaggage, this.getActiveBaggage = g2.getActiveBaggage, this.setBaggage = g2.setBaggage, this.deleteBaggage = g2.deleteBaggage;
            }
            static getInstance() {
              return this._instance || (this._instance = new a3()), this._instance;
            }
            setGlobalPropagator(a4) {
              return (0, d2.registerGlobal)(j2, a4, i2.DiagAPI.instance());
            }
            inject(a4, b3, c4 = f2.defaultTextMapSetter) {
              return this._getGlobalPropagator().inject(a4, b3, c4);
            }
            extract(a4, b3, c4 = f2.defaultTextMapGetter) {
              return this._getGlobalPropagator().extract(a4, b3, c4);
            }
            fields() {
              return this._getGlobalPropagator().fields();
            }
            disable() {
              (0, d2.unregisterGlobal)(j2, i2.DiagAPI.instance());
            }
            _getGlobalPropagator() {
              return (0, d2.getGlobal)(j2) || k2;
            }
          };
        }, 397: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.TraceAPI = void 0;
          let d2 = c3(221), e2 = c3(498), f2 = c3(477), g2 = c3(793), h2 = c3(44), i2 = "trace";
          b2.TraceAPI = class a3 {
            constructor() {
              this._proxyTracerProvider = new e2.ProxyTracerProvider(), this.wrapSpanContext = f2.wrapSpanContext, this.isSpanContextValid = f2.isSpanContextValid, this.deleteSpan = g2.deleteSpan, this.getSpan = g2.getSpan, this.getActiveSpan = g2.getActiveSpan, this.getSpanContext = g2.getSpanContext, this.setSpan = g2.setSpan, this.setSpanContext = g2.setSpanContext;
            }
            static getInstance() {
              return this._instance || (this._instance = new a3()), this._instance;
            }
            setGlobalTracerProvider(a4) {
              let b3 = (0, d2.registerGlobal)(i2, this._proxyTracerProvider, h2.DiagAPI.instance());
              return b3 && this._proxyTracerProvider.setDelegate(a4), b3;
            }
            getTracerProvider() {
              return (0, d2.getGlobal)(i2) || this._proxyTracerProvider;
            }
            getTracer(a4, b3) {
              return this.getTracerProvider().getTracer(a4, b3);
            }
            disable() {
              (0, d2.unregisterGlobal)(i2, h2.DiagAPI.instance()), this._proxyTracerProvider = new e2.ProxyTracerProvider();
            }
          };
        }, 398: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.deleteBaggage = b2.setBaggage = b2.getActiveBaggage = b2.getBaggage = void 0;
          let d2 = c3(912), e2 = (0, c3(23).createContextKey)("OpenTelemetry Baggage Key");
          function f2(a3) {
            return a3.getValue(e2) || void 0;
          }
          b2.getBaggage = f2, b2.getActiveBaggage = function() {
            return f2(d2.ContextAPI.getInstance().active());
          }, b2.setBaggage = function(a3, b3) {
            return a3.setValue(e2, b3);
          }, b2.deleteBaggage = function(a3) {
            return a3.deleteValue(e2);
          };
        }, 152: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.BaggageImpl = void 0, b2.BaggageImpl = class a3 {
            constructor(a4) {
              this._entries = a4 ? new Map(a4) : /* @__PURE__ */ new Map();
            }
            getEntry(a4) {
              let b3 = this._entries.get(a4);
              if (b3) return Object.assign({}, b3);
            }
            getAllEntries() {
              return Array.from(this._entries.entries()).map(([a4, b3]) => [a4, b3]);
            }
            setEntry(b3, c3) {
              let d2 = new a3(this._entries);
              return d2._entries.set(b3, c3), d2;
            }
            removeEntry(b3) {
              let c3 = new a3(this._entries);
              return c3._entries.delete(b3), c3;
            }
            removeEntries(...b3) {
              let c3 = new a3(this._entries);
              for (let a4 of b3) c3._entries.delete(a4);
              return c3;
            }
            clear() {
              return new a3();
            }
          };
        }, 647: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.baggageEntryMetadataSymbol = void 0, b2.baggageEntryMetadataSymbol = /* @__PURE__ */ Symbol("BaggageEntryMetadata");
        }, 504: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.baggageEntryMetadataFromString = b2.createBaggage = void 0;
          let d2 = c3(44), e2 = c3(152), f2 = c3(647), g2 = d2.DiagAPI.instance();
          b2.createBaggage = function(a3 = {}) {
            return new e2.BaggageImpl(new Map(Object.entries(a3)));
          }, b2.baggageEntryMetadataFromString = function(a3) {
            return "string" != typeof a3 && (g2.error(`Cannot create baggage metadata from unknown type: ${typeof a3}`), a3 = ""), { __TYPE__: f2.baggageEntryMetadataSymbol, toString: () => a3 };
          };
        }, 778: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.context = void 0, b2.context = c3(912).ContextAPI.getInstance();
        }, 108: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NoopContextManager = void 0;
          let d2 = c3(23);
          b2.NoopContextManager = class {
            active() {
              return d2.ROOT_CONTEXT;
            }
            with(a3, b3, c4, ...d3) {
              return b3.call(c4, ...d3);
            }
            bind(a3, b3) {
              return b3;
            }
            enable() {
              return this;
            }
            disable() {
              return this;
            }
          };
        }, 23: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.ROOT_CONTEXT = b2.createContextKey = void 0, b2.createContextKey = function(a3) {
            return Symbol.for(a3);
          }, b2.ROOT_CONTEXT = new class a3 {
            constructor(b3) {
              let c3 = this;
              c3._currentContext = b3 ? new Map(b3) : /* @__PURE__ */ new Map(), c3.getValue = (a4) => c3._currentContext.get(a4), c3.setValue = (b4, d2) => {
                let e2 = new a3(c3._currentContext);
                return e2._currentContext.set(b4, d2), e2;
              }, c3.deleteValue = (b4) => {
                let d2 = new a3(c3._currentContext);
                return d2._currentContext.delete(b4), d2;
              };
            }
          }();
        }, 304: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.diag = void 0, b2.diag = c3(44).DiagAPI.instance();
        }, 757: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.DiagComponentLogger = void 0;
          let d2 = c3(221);
          function e2(a3, b3, c4) {
            let e3 = (0, d2.getGlobal)("diag");
            if (e3) return c4.unshift(b3), e3[a3](...c4);
          }
          b2.DiagComponentLogger = class {
            constructor(a3) {
              this._namespace = a3.namespace || "DiagComponentLogger";
            }
            debug(...a3) {
              return e2("debug", this._namespace, a3);
            }
            error(...a3) {
              return e2("error", this._namespace, a3);
            }
            info(...a3) {
              return e2("info", this._namespace, a3);
            }
            warn(...a3) {
              return e2("warn", this._namespace, a3);
            }
            verbose(...a3) {
              return e2("verbose", this._namespace, a3);
            }
          };
        }, 83: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.DiagConsoleLogger = void 0;
          let c3 = [{ n: "error", c: "error" }, { n: "warn", c: "warn" }, { n: "info", c: "info" }, { n: "debug", c: "debug" }, { n: "verbose", c: "trace" }];
          b2.DiagConsoleLogger = class {
            constructor() {
              for (let a3 = 0; a3 < c3.length; a3++) this[c3[a3].n] = /* @__PURE__ */ (function(a4) {
                return function(...b3) {
                  if (console) {
                    let c4 = console[a4];
                    if ("function" != typeof c4 && (c4 = console.log), "function" == typeof c4) return c4.apply(console, b3);
                  }
                };
              })(c3[a3].c);
            }
          };
        }, 412: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.createLogLevelDiagLogger = void 0;
          let d2 = c3(711);
          b2.createLogLevelDiagLogger = function(a3, b3) {
            function c4(c5, d3) {
              let e2 = b3[c5];
              return "function" == typeof e2 && a3 >= d3 ? e2.bind(b3) : function() {
              };
            }
            return a3 < d2.DiagLogLevel.NONE ? a3 = d2.DiagLogLevel.NONE : a3 > d2.DiagLogLevel.ALL && (a3 = d2.DiagLogLevel.ALL), b3 = b3 || {}, { error: c4("error", d2.DiagLogLevel.ERROR), warn: c4("warn", d2.DiagLogLevel.WARN), info: c4("info", d2.DiagLogLevel.INFO), debug: c4("debug", d2.DiagLogLevel.DEBUG), verbose: c4("verbose", d2.DiagLogLevel.VERBOSE) };
          };
        }, 711: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.DiagLogLevel = void 0, (c3 = b2.DiagLogLevel || (b2.DiagLogLevel = {}))[c3.NONE = 0] = "NONE", c3[c3.ERROR = 30] = "ERROR", c3[c3.WARN = 50] = "WARN", c3[c3.INFO = 60] = "INFO", c3[c3.DEBUG = 70] = "DEBUG", c3[c3.VERBOSE = 80] = "VERBOSE", c3[c3.ALL = 9999] = "ALL";
        }, 221: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.unregisterGlobal = b2.getGlobal = b2.registerGlobal = void 0;
          let d2 = c3(678), e2 = c3(652), f2 = c3(662), g2 = e2.VERSION.split(".")[0], h2 = /* @__PURE__ */ Symbol.for(`opentelemetry.js.api.${g2}`), i2 = d2._globalThis;
          b2.registerGlobal = function(a3, b3, c4, d3 = false) {
            var f3;
            let g3 = i2[h2] = null != (f3 = i2[h2]) ? f3 : { version: e2.VERSION };
            if (!d3 && g3[a3]) {
              let b4 = Error(`@opentelemetry/api: Attempted duplicate registration of API: ${a3}`);
              return c4.error(b4.stack || b4.message), false;
            }
            if (g3.version !== e2.VERSION) {
              let b4 = Error(`@opentelemetry/api: Registration of version v${g3.version} for ${a3} does not match previously registered API v${e2.VERSION}`);
              return c4.error(b4.stack || b4.message), false;
            }
            return g3[a3] = b3, c4.debug(`@opentelemetry/api: Registered a global for ${a3} v${e2.VERSION}.`), true;
          }, b2.getGlobal = function(a3) {
            var b3, c4;
            let d3 = null == (b3 = i2[h2]) ? void 0 : b3.version;
            if (d3 && (0, f2.isCompatible)(d3)) return null == (c4 = i2[h2]) ? void 0 : c4[a3];
          }, b2.unregisterGlobal = function(a3, b3) {
            b3.debug(`@opentelemetry/api: Unregistering a global for ${a3} v${e2.VERSION}.`);
            let c4 = i2[h2];
            c4 && delete c4[a3];
          };
        }, 662: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.isCompatible = b2._makeCompatibilityCheck = void 0;
          let d2 = c3(652), e2 = /^(\d+)\.(\d+)\.(\d+)(-(.+))?$/;
          function f2(a3) {
            let b3 = /* @__PURE__ */ new Set([a3]), c4 = /* @__PURE__ */ new Set(), d3 = a3.match(e2);
            if (!d3) return () => false;
            let f3 = { major: +d3[1], minor: +d3[2], patch: +d3[3], prerelease: d3[4] };
            if (null != f3.prerelease) return function(b4) {
              return b4 === a3;
            };
            function g2(a4) {
              return c4.add(a4), false;
            }
            return function(a4) {
              if (b3.has(a4)) return true;
              if (c4.has(a4)) return false;
              let d4 = a4.match(e2);
              if (!d4) return g2(a4);
              let h2 = { major: +d4[1], minor: +d4[2], patch: +d4[3], prerelease: d4[4] };
              if (null != h2.prerelease || f3.major !== h2.major) return g2(a4);
              if (0 === f3.major) return f3.minor === h2.minor && f3.patch <= h2.patch ? (b3.add(a4), true) : g2(a4);
              return f3.minor <= h2.minor ? (b3.add(a4), true) : g2(a4);
            };
          }
          b2._makeCompatibilityCheck = f2, b2.isCompatible = f2(d2.VERSION);
        }, 120: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.metrics = void 0, b2.metrics = c3(262).MetricsAPI.getInstance();
        }, 532: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.ValueType = void 0, (c3 = b2.ValueType || (b2.ValueType = {}))[c3.INT = 0] = "INT", c3[c3.DOUBLE = 1] = "DOUBLE";
        }, 440: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.createNoopMeter = b2.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC = b2.NOOP_OBSERVABLE_GAUGE_METRIC = b2.NOOP_OBSERVABLE_COUNTER_METRIC = b2.NOOP_UP_DOWN_COUNTER_METRIC = b2.NOOP_HISTOGRAM_METRIC = b2.NOOP_COUNTER_METRIC = b2.NOOP_METER = b2.NoopObservableUpDownCounterMetric = b2.NoopObservableGaugeMetric = b2.NoopObservableCounterMetric = b2.NoopObservableMetric = b2.NoopHistogramMetric = b2.NoopUpDownCounterMetric = b2.NoopCounterMetric = b2.NoopMetric = b2.NoopMeter = void 0;
          class c3 {
            createHistogram(a3, c4) {
              return b2.NOOP_HISTOGRAM_METRIC;
            }
            createCounter(a3, c4) {
              return b2.NOOP_COUNTER_METRIC;
            }
            createUpDownCounter(a3, c4) {
              return b2.NOOP_UP_DOWN_COUNTER_METRIC;
            }
            createObservableGauge(a3, c4) {
              return b2.NOOP_OBSERVABLE_GAUGE_METRIC;
            }
            createObservableCounter(a3, c4) {
              return b2.NOOP_OBSERVABLE_COUNTER_METRIC;
            }
            createObservableUpDownCounter(a3, c4) {
              return b2.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC;
            }
            addBatchObservableCallback(a3, b3) {
            }
            removeBatchObservableCallback(a3) {
            }
          }
          b2.NoopMeter = c3;
          class d2 {
          }
          b2.NoopMetric = d2;
          class e2 extends d2 {
            add(a3, b3) {
            }
          }
          b2.NoopCounterMetric = e2;
          class f2 extends d2 {
            add(a3, b3) {
            }
          }
          b2.NoopUpDownCounterMetric = f2;
          class g2 extends d2 {
            record(a3, b3) {
            }
          }
          b2.NoopHistogramMetric = g2;
          class h2 {
            addCallback(a3) {
            }
            removeCallback(a3) {
            }
          }
          b2.NoopObservableMetric = h2;
          class i2 extends h2 {
          }
          b2.NoopObservableCounterMetric = i2;
          class j2 extends h2 {
          }
          b2.NoopObservableGaugeMetric = j2;
          class k2 extends h2 {
          }
          b2.NoopObservableUpDownCounterMetric = k2, b2.NOOP_METER = new c3(), b2.NOOP_COUNTER_METRIC = new e2(), b2.NOOP_HISTOGRAM_METRIC = new g2(), b2.NOOP_UP_DOWN_COUNTER_METRIC = new f2(), b2.NOOP_OBSERVABLE_COUNTER_METRIC = new i2(), b2.NOOP_OBSERVABLE_GAUGE_METRIC = new j2(), b2.NOOP_OBSERVABLE_UP_DOWN_COUNTER_METRIC = new k2(), b2.createNoopMeter = function() {
            return b2.NOOP_METER;
          };
        }, 586: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NOOP_METER_PROVIDER = b2.NoopMeterProvider = void 0;
          let d2 = c3(440);
          class e2 {
            getMeter(a3, b3, c4) {
              return d2.NOOP_METER;
            }
          }
          b2.NoopMeterProvider = e2, b2.NOOP_METER_PROVIDER = new e2();
        }, 678: function(a2, b2, c3) {
          var d2 = this && this.__createBinding || (Object.create ? function(a3, b3, c4, d3) {
            void 0 === d3 && (d3 = c4), Object.defineProperty(a3, d3, { enumerable: true, get: function() {
              return b3[c4];
            } });
          } : function(a3, b3, c4, d3) {
            void 0 === d3 && (d3 = c4), a3[d3] = b3[c4];
          }), e2 = this && this.__exportStar || function(a3, b3) {
            for (var c4 in a3) "default" === c4 || Object.prototype.hasOwnProperty.call(b3, c4) || d2(b3, a3, c4);
          };
          Object.defineProperty(b2, "__esModule", { value: true }), e2(c3(59), b2);
        }, 460: (b2, c3) => {
          Object.defineProperty(c3, "__esModule", { value: true }), c3._globalThis = void 0, c3._globalThis = "object" == typeof globalThis ? globalThis : a.g;
        }, 59: function(a2, b2, c3) {
          var d2 = this && this.__createBinding || (Object.create ? function(a3, b3, c4, d3) {
            void 0 === d3 && (d3 = c4), Object.defineProperty(a3, d3, { enumerable: true, get: function() {
              return b3[c4];
            } });
          } : function(a3, b3, c4, d3) {
            void 0 === d3 && (d3 = c4), a3[d3] = b3[c4];
          }), e2 = this && this.__exportStar || function(a3, b3) {
            for (var c4 in a3) "default" === c4 || Object.prototype.hasOwnProperty.call(b3, c4) || d2(b3, a3, c4);
          };
          Object.defineProperty(b2, "__esModule", { value: true }), e2(c3(460), b2);
        }, 27: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.propagation = void 0, b2.propagation = c3(25).PropagationAPI.getInstance();
        }, 19: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NoopTextMapPropagator = void 0, b2.NoopTextMapPropagator = class {
            inject(a3, b3) {
            }
            extract(a3, b3) {
              return a3;
            }
            fields() {
              return [];
            }
          };
        }, 92: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.defaultTextMapSetter = b2.defaultTextMapGetter = void 0, b2.defaultTextMapGetter = { get(a3, b3) {
            if (null != a3) return a3[b3];
          }, keys: (a3) => null == a3 ? [] : Object.keys(a3) }, b2.defaultTextMapSetter = { set(a3, b3, c3) {
            null != a3 && (a3[b3] = c3);
          } };
        }, 816: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.trace = void 0, b2.trace = c3(397).TraceAPI.getInstance();
        }, 374: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NonRecordingSpan = void 0;
          let d2 = c3(546);
          b2.NonRecordingSpan = class {
            constructor(a3 = d2.INVALID_SPAN_CONTEXT) {
              this._spanContext = a3;
            }
            spanContext() {
              return this._spanContext;
            }
            setAttribute(a3, b3) {
              return this;
            }
            setAttributes(a3) {
              return this;
            }
            addEvent(a3, b3) {
              return this;
            }
            setStatus(a3) {
              return this;
            }
            updateName(a3) {
              return this;
            }
            end(a3) {
            }
            isRecording() {
              return false;
            }
            recordException(a3, b3) {
            }
          };
        }, 637: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NoopTracer = void 0;
          let d2 = c3(912), e2 = c3(793), f2 = c3(374), g2 = c3(477), h2 = d2.ContextAPI.getInstance();
          b2.NoopTracer = class {
            startSpan(a3, b3, c4 = h2.active()) {
              var d3;
              if (null == b3 ? void 0 : b3.root) return new f2.NonRecordingSpan();
              let i2 = c4 && (0, e2.getSpanContext)(c4);
              return "object" == typeof (d3 = i2) && "string" == typeof d3.spanId && "string" == typeof d3.traceId && "number" == typeof d3.traceFlags && (0, g2.isSpanContextValid)(i2) ? new f2.NonRecordingSpan(i2) : new f2.NonRecordingSpan();
            }
            startActiveSpan(a3, b3, c4, d3) {
              let f3, g3, i2;
              if (arguments.length < 2) return;
              2 == arguments.length ? i2 = b3 : 3 == arguments.length ? (f3 = b3, i2 = c4) : (f3 = b3, g3 = c4, i2 = d3);
              let j2 = null != g3 ? g3 : h2.active(), k2 = this.startSpan(a3, f3, j2), l2 = (0, e2.setSpan)(j2, k2);
              return h2.with(l2, i2, void 0, k2);
            }
          };
        }, 76: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.NoopTracerProvider = void 0;
          let d2 = c3(637);
          b2.NoopTracerProvider = class {
            getTracer(a3, b3, c4) {
              return new d2.NoopTracer();
            }
          };
        }, 779: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.ProxyTracer = void 0;
          let d2 = new (c3(637)).NoopTracer();
          b2.ProxyTracer = class {
            constructor(a3, b3, c4, d3) {
              this._provider = a3, this.name = b3, this.version = c4, this.options = d3;
            }
            startSpan(a3, b3, c4) {
              return this._getTracer().startSpan(a3, b3, c4);
            }
            startActiveSpan(a3, b3, c4, d3) {
              let e2 = this._getTracer();
              return Reflect.apply(e2.startActiveSpan, e2, arguments);
            }
            _getTracer() {
              if (this._delegate) return this._delegate;
              let a3 = this._provider.getDelegateTracer(this.name, this.version, this.options);
              return a3 ? (this._delegate = a3, this._delegate) : d2;
            }
          };
        }, 498: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.ProxyTracerProvider = void 0;
          let d2 = c3(779), e2 = new (c3(76)).NoopTracerProvider();
          b2.ProxyTracerProvider = class {
            getTracer(a3, b3, c4) {
              var e3;
              return null != (e3 = this.getDelegateTracer(a3, b3, c4)) ? e3 : new d2.ProxyTracer(this, a3, b3, c4);
            }
            getDelegate() {
              var a3;
              return null != (a3 = this._delegate) ? a3 : e2;
            }
            setDelegate(a3) {
              this._delegate = a3;
            }
            getDelegateTracer(a3, b3, c4) {
              var d3;
              return null == (d3 = this._delegate) ? void 0 : d3.getTracer(a3, b3, c4);
            }
          };
        }, 312: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.SamplingDecision = void 0, (c3 = b2.SamplingDecision || (b2.SamplingDecision = {}))[c3.NOT_RECORD = 0] = "NOT_RECORD", c3[c3.RECORD = 1] = "RECORD", c3[c3.RECORD_AND_SAMPLED = 2] = "RECORD_AND_SAMPLED";
        }, 793: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.getSpanContext = b2.setSpanContext = b2.deleteSpan = b2.setSpan = b2.getActiveSpan = b2.getSpan = void 0;
          let d2 = c3(23), e2 = c3(374), f2 = c3(912), g2 = (0, d2.createContextKey)("OpenTelemetry Context Key SPAN");
          function h2(a3) {
            return a3.getValue(g2) || void 0;
          }
          function i2(a3, b3) {
            return a3.setValue(g2, b3);
          }
          b2.getSpan = h2, b2.getActiveSpan = function() {
            return h2(f2.ContextAPI.getInstance().active());
          }, b2.setSpan = i2, b2.deleteSpan = function(a3) {
            return a3.deleteValue(g2);
          }, b2.setSpanContext = function(a3, b3) {
            return i2(a3, new e2.NonRecordingSpan(b3));
          }, b2.getSpanContext = function(a3) {
            var b3;
            return null == (b3 = h2(a3)) ? void 0 : b3.spanContext();
          };
        }, 285: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.TraceStateImpl = void 0;
          let d2 = c3(240);
          b2.TraceStateImpl = class a3 {
            constructor(a4) {
              this._internalState = /* @__PURE__ */ new Map(), a4 && this._parse(a4);
            }
            set(a4, b3) {
              let c4 = this._clone();
              return c4._internalState.has(a4) && c4._internalState.delete(a4), c4._internalState.set(a4, b3), c4;
            }
            unset(a4) {
              let b3 = this._clone();
              return b3._internalState.delete(a4), b3;
            }
            get(a4) {
              return this._internalState.get(a4);
            }
            serialize() {
              return this._keys().reduce((a4, b3) => (a4.push(b3 + "=" + this.get(b3)), a4), []).join(",");
            }
            _parse(a4) {
              !(a4.length > 512) && (this._internalState = a4.split(",").reverse().reduce((a5, b3) => {
                let c4 = b3.trim(), e2 = c4.indexOf("=");
                if (-1 !== e2) {
                  let f2 = c4.slice(0, e2), g2 = c4.slice(e2 + 1, b3.length);
                  (0, d2.validateKey)(f2) && (0, d2.validateValue)(g2) && a5.set(f2, g2);
                }
                return a5;
              }, /* @__PURE__ */ new Map()), this._internalState.size > 32 && (this._internalState = new Map(Array.from(this._internalState.entries()).reverse().slice(0, 32))));
            }
            _keys() {
              return Array.from(this._internalState.keys()).reverse();
            }
            _clone() {
              let b3 = new a3();
              return b3._internalState = new Map(this._internalState), b3;
            }
          };
        }, 240: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.validateValue = b2.validateKey = void 0;
          let c3 = "[_0-9a-z-*/]", d2 = `[a-z]${c3}{0,255}`, e2 = `[a-z0-9]${c3}{0,240}@[a-z]${c3}{0,13}`, f2 = RegExp(`^(?:${d2}|${e2})$`), g2 = /^[ -~]{0,255}[!-~]$/, h2 = /,|=/;
          b2.validateKey = function(a3) {
            return f2.test(a3);
          }, b2.validateValue = function(a3) {
            return g2.test(a3) && !h2.test(a3);
          };
        }, 87: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.createTraceState = void 0;
          let d2 = c3(285);
          b2.createTraceState = function(a3) {
            return new d2.TraceStateImpl(a3);
          };
        }, 546: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.INVALID_SPAN_CONTEXT = b2.INVALID_TRACEID = b2.INVALID_SPANID = void 0;
          let d2 = c3(731);
          b2.INVALID_SPANID = "0000000000000000", b2.INVALID_TRACEID = "00000000000000000000000000000000", b2.INVALID_SPAN_CONTEXT = { traceId: b2.INVALID_TRACEID, spanId: b2.INVALID_SPANID, traceFlags: d2.TraceFlags.NONE };
        }, 613: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.SpanKind = void 0, (c3 = b2.SpanKind || (b2.SpanKind = {}))[c3.INTERNAL = 0] = "INTERNAL", c3[c3.SERVER = 1] = "SERVER", c3[c3.CLIENT = 2] = "CLIENT", c3[c3.PRODUCER = 3] = "PRODUCER", c3[c3.CONSUMER = 4] = "CONSUMER";
        }, 477: (a2, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.wrapSpanContext = b2.isSpanContextValid = b2.isValidSpanId = b2.isValidTraceId = void 0;
          let d2 = c3(546), e2 = c3(374), f2 = /^([0-9a-f]{32})$/i, g2 = /^[0-9a-f]{16}$/i;
          function h2(a3) {
            return f2.test(a3) && a3 !== d2.INVALID_TRACEID;
          }
          function i2(a3) {
            return g2.test(a3) && a3 !== d2.INVALID_SPANID;
          }
          b2.isValidTraceId = h2, b2.isValidSpanId = i2, b2.isSpanContextValid = function(a3) {
            return h2(a3.traceId) && i2(a3.spanId);
          }, b2.wrapSpanContext = function(a3) {
            return new e2.NonRecordingSpan(a3);
          };
        }, 854: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.SpanStatusCode = void 0, (c3 = b2.SpanStatusCode || (b2.SpanStatusCode = {}))[c3.UNSET = 0] = "UNSET", c3[c3.OK = 1] = "OK", c3[c3.ERROR = 2] = "ERROR";
        }, 731: (a2, b2) => {
          var c3;
          Object.defineProperty(b2, "__esModule", { value: true }), b2.TraceFlags = void 0, (c3 = b2.TraceFlags || (b2.TraceFlags = {}))[c3.NONE = 0] = "NONE", c3[c3.SAMPLED = 1] = "SAMPLED";
        }, 652: (a2, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.VERSION = void 0, b2.VERSION = "1.6.0";
        } }, y = {};
        function z(a2) {
          var b2 = y[a2];
          if (void 0 !== b2) return b2.exports;
          var c3 = y[a2] = { exports: {} }, d2 = true;
          try {
            x[a2].call(c3.exports, c3, c3.exports, z), d2 = false;
          } finally {
            d2 && delete y[a2];
          }
          return c3.exports;
        }
        z.ab = "/ROOT/node_modules/next/dist/compiled/@opentelemetry/api/";
        var A = {};
        Object.defineProperty(A, "__esModule", { value: true }), A.trace = A.propagation = A.metrics = A.diag = A.context = A.INVALID_SPAN_CONTEXT = A.INVALID_TRACEID = A.INVALID_SPANID = A.isValidSpanId = A.isValidTraceId = A.isSpanContextValid = A.createTraceState = A.TraceFlags = A.SpanStatusCode = A.SpanKind = A.SamplingDecision = A.ProxyTracerProvider = A.ProxyTracer = A.defaultTextMapSetter = A.defaultTextMapGetter = A.ValueType = A.createNoopMeter = A.DiagLogLevel = A.DiagConsoleLogger = A.ROOT_CONTEXT = A.createContextKey = A.baggageEntryMetadataFromString = void 0, h = z(504), Object.defineProperty(A, "baggageEntryMetadataFromString", { enumerable: true, get: function() {
          return h.baggageEntryMetadataFromString;
        } }), i = z(23), Object.defineProperty(A, "createContextKey", { enumerable: true, get: function() {
          return i.createContextKey;
        } }), Object.defineProperty(A, "ROOT_CONTEXT", { enumerable: true, get: function() {
          return i.ROOT_CONTEXT;
        } }), j = z(83), Object.defineProperty(A, "DiagConsoleLogger", { enumerable: true, get: function() {
          return j.DiagConsoleLogger;
        } }), k = z(711), Object.defineProperty(A, "DiagLogLevel", { enumerable: true, get: function() {
          return k.DiagLogLevel;
        } }), l = z(440), Object.defineProperty(A, "createNoopMeter", { enumerable: true, get: function() {
          return l.createNoopMeter;
        } }), m = z(532), Object.defineProperty(A, "ValueType", { enumerable: true, get: function() {
          return m.ValueType;
        } }), n = z(92), Object.defineProperty(A, "defaultTextMapGetter", { enumerable: true, get: function() {
          return n.defaultTextMapGetter;
        } }), Object.defineProperty(A, "defaultTextMapSetter", { enumerable: true, get: function() {
          return n.defaultTextMapSetter;
        } }), o = z(779), Object.defineProperty(A, "ProxyTracer", { enumerable: true, get: function() {
          return o.ProxyTracer;
        } }), p = z(498), Object.defineProperty(A, "ProxyTracerProvider", { enumerable: true, get: function() {
          return p.ProxyTracerProvider;
        } }), q = z(312), Object.defineProperty(A, "SamplingDecision", { enumerable: true, get: function() {
          return q.SamplingDecision;
        } }), r = z(613), Object.defineProperty(A, "SpanKind", { enumerable: true, get: function() {
          return r.SpanKind;
        } }), s = z(854), Object.defineProperty(A, "SpanStatusCode", { enumerable: true, get: function() {
          return s.SpanStatusCode;
        } }), t = z(731), Object.defineProperty(A, "TraceFlags", { enumerable: true, get: function() {
          return t.TraceFlags;
        } }), u = z(87), Object.defineProperty(A, "createTraceState", { enumerable: true, get: function() {
          return u.createTraceState;
        } }), v = z(477), Object.defineProperty(A, "isSpanContextValid", { enumerable: true, get: function() {
          return v.isSpanContextValid;
        } }), Object.defineProperty(A, "isValidTraceId", { enumerable: true, get: function() {
          return v.isValidTraceId;
        } }), Object.defineProperty(A, "isValidSpanId", { enumerable: true, get: function() {
          return v.isValidSpanId;
        } }), w = z(546), Object.defineProperty(A, "INVALID_SPANID", { enumerable: true, get: function() {
          return w.INVALID_SPANID;
        } }), Object.defineProperty(A, "INVALID_TRACEID", { enumerable: true, get: function() {
          return w.INVALID_TRACEID;
        } }), Object.defineProperty(A, "INVALID_SPAN_CONTEXT", { enumerable: true, get: function() {
          return w.INVALID_SPAN_CONTEXT;
        } }), c2 = z(778), Object.defineProperty(A, "context", { enumerable: true, get: function() {
          return c2.context;
        } }), d = z(304), Object.defineProperty(A, "diag", { enumerable: true, get: function() {
          return d.diag;
        } }), e = z(120), Object.defineProperty(A, "metrics", { enumerable: true, get: function() {
          return e.metrics;
        } }), f = z(27), Object.defineProperty(A, "propagation", { enumerable: true, get: function() {
          return f.propagation;
        } }), g = z(816), Object.defineProperty(A, "trace", { enumerable: true, get: function() {
          return g.trace;
        } }), A.default = { context: c2.context, diag: d.diag, metrics: e.metrics, propagation: f.propagation, trace: g.trace }, b.exports = A;
      })();
    }, 71498, (a, b, c) => {
      (() => {
        "use strict";
        "u" > typeof __nccwpck_require__ && (__nccwpck_require__.ab = "/ROOT/node_modules/next/dist/compiled/cookie/");
        var a2, c2, d, e, f = {};
        f.parse = function(b2, c3) {
          if ("string" != typeof b2) throw TypeError("argument str must be a string");
          for (var e2 = {}, f2 = b2.split(d), g = (c3 || {}).decode || a2, h = 0; h < f2.length; h++) {
            var i = f2[h], j = i.indexOf("=");
            if (!(j < 0)) {
              var k = i.substr(0, j).trim(), l = i.substr(++j, i.length).trim();
              '"' == l[0] && (l = l.slice(1, -1)), void 0 == e2[k] && (e2[k] = (function(a3, b3) {
                try {
                  return b3(a3);
                } catch (b4) {
                  return a3;
                }
              })(l, g));
            }
          }
          return e2;
        }, f.serialize = function(a3, b2, d2) {
          var f2 = d2 || {}, g = f2.encode || c2;
          if ("function" != typeof g) throw TypeError("option encode is invalid");
          if (!e.test(a3)) throw TypeError("argument name is invalid");
          var h = g(b2);
          if (h && !e.test(h)) throw TypeError("argument val is invalid");
          var i = a3 + "=" + h;
          if (null != f2.maxAge) {
            var j = f2.maxAge - 0;
            if (isNaN(j) || !isFinite(j)) throw TypeError("option maxAge is invalid");
            i += "; Max-Age=" + Math.floor(j);
          }
          if (f2.domain) {
            if (!e.test(f2.domain)) throw TypeError("option domain is invalid");
            i += "; Domain=" + f2.domain;
          }
          if (f2.path) {
            if (!e.test(f2.path)) throw TypeError("option path is invalid");
            i += "; Path=" + f2.path;
          }
          if (f2.expires) {
            if ("function" != typeof f2.expires.toUTCString) throw TypeError("option expires is invalid");
            i += "; Expires=" + f2.expires.toUTCString();
          }
          if (f2.httpOnly && (i += "; HttpOnly"), f2.secure && (i += "; Secure"), f2.sameSite) switch ("string" == typeof f2.sameSite ? f2.sameSite.toLowerCase() : f2.sameSite) {
            case true:
            case "strict":
              i += "; SameSite=Strict";
              break;
            case "lax":
              i += "; SameSite=Lax";
              break;
            case "none":
              i += "; SameSite=None";
              break;
            default:
              throw TypeError("option sameSite is invalid");
          }
          return i;
        }, a2 = decodeURIComponent, c2 = encodeURIComponent, d = /; */, e = /^[\u0009\u0020-\u007e\u0080-\u00ff]+$/, b.exports = f;
      })();
    }, 63398, (a, b, c) => {
      var d = { 226: (a2, b2, c2) => {
        "use strict";
        var d2 = c2(302), e2 = c2(551);
        function f2() {
          this.pending = null, this.pendingTotal = 0, this.blockSize = this.constructor.blockSize, this.outSize = this.constructor.outSize, this.hmacStrength = this.constructor.hmacStrength, this.padLength = this.constructor.padLength / 8, this.endian = "big", this._delta8 = this.blockSize / 8, this._delta32 = this.blockSize / 32;
        }
        b2.BlockHash = f2, f2.prototype.update = function(a3, b3) {
          if (a3 = d2.toArray(a3, b3), this.pending ? this.pending = this.pending.concat(a3) : this.pending = a3, this.pendingTotal += a3.length, this.pending.length >= this._delta8) {
            var c3 = (a3 = this.pending).length % this._delta8;
            this.pending = a3.slice(a3.length - c3, a3.length), 0 === this.pending.length && (this.pending = null), a3 = d2.join32(a3, 0, a3.length - c3, this.endian);
            for (var e3 = 0; e3 < a3.length; e3 += this._delta32) this._update(a3, e3, e3 + this._delta32);
          }
          return this;
        }, f2.prototype.digest = function(a3) {
          return this.update(this._pad()), e2(null === this.pending), this._digest(a3);
        }, f2.prototype._pad = function() {
          var a3 = this.pendingTotal, b3 = this._delta8, c3 = b3 - (a3 + this.padLength) % b3, d3 = Array(c3 + this.padLength);
          d3[0] = 128;
          for (var e3 = 1; e3 < c3; e3++) d3[e3] = 0;
          if (a3 <<= 3, "big" === this.endian) {
            for (var f3 = 8; f3 < this.padLength; f3++) d3[e3++] = 0;
            d3[e3++] = 0, d3[e3++] = 0, d3[e3++] = 0, d3[e3++] = 0, d3[e3++] = a3 >>> 24 & 255, d3[e3++] = a3 >>> 16 & 255, d3[e3++] = a3 >>> 8 & 255, d3[e3++] = 255 & a3;
          } else for (d3[e3++] = 255 & a3, d3[e3++] = a3 >>> 8 & 255, d3[e3++] = a3 >>> 16 & 255, d3[e3++] = a3 >>> 24 & 255, d3[e3++] = 0, d3[e3++] = 0, d3[e3++] = 0, d3[e3++] = 0, f3 = 8; f3 < this.padLength; f3++) d3[e3++] = 0;
          return d3;
        };
      }, 563: (a2, b2, c2) => {
        "use strict";
        var d2 = c2(302), e2 = c2(226), f2 = c2(101), g = c2(551), h = d2.sum32, i = d2.sum32_4, j = d2.sum32_5, k = f2.ch32, l = f2.maj32, m = f2.s0_256, n = f2.s1_256, o = f2.g0_256, p = f2.g1_256, q = e2.BlockHash, r = [1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221, 3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580, 3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986, 2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895, 666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037, 2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344, 430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779, 1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298];
        function s() {
          if (!(this instanceof s)) return new s();
          q.call(this), this.h = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225], this.k = r, this.W = Array(64);
        }
        d2.inherits(s, q), a2.exports = s, s.blockSize = 512, s.outSize = 256, s.hmacStrength = 192, s.padLength = 64, s.prototype._update = function(a3, b3) {
          for (var c3 = this.W, d3 = 0; d3 < 16; d3++) c3[d3] = a3[b3 + d3];
          for (; d3 < c3.length; d3++) c3[d3] = i(p(c3[d3 - 2]), c3[d3 - 7], o(c3[d3 - 15]), c3[d3 - 16]);
          var e3 = this.h[0], f3 = this.h[1], q2 = this.h[2], r2 = this.h[3], s2 = this.h[4], t = this.h[5], u = this.h[6], v = this.h[7];
          for (g(this.k.length === c3.length), d3 = 0; d3 < c3.length; d3++) {
            var w = j(v, n(s2), k(s2, t, u), this.k[d3], c3[d3]), x = h(m(e3), l(e3, f3, q2));
            v = u, u = t, t = s2, s2 = h(r2, w), r2 = q2, q2 = f3, f3 = e3, e3 = h(w, x);
          }
          this.h[0] = h(this.h[0], e3), this.h[1] = h(this.h[1], f3), this.h[2] = h(this.h[2], q2), this.h[3] = h(this.h[3], r2), this.h[4] = h(this.h[4], s2), this.h[5] = h(this.h[5], t), this.h[6] = h(this.h[6], u), this.h[7] = h(this.h[7], v);
        }, s.prototype._digest = function(a3) {
          return "hex" === a3 ? d2.toHex32(this.h, "big") : d2.split32(this.h, "big");
        };
      }, 101: (a2, b2, c2) => {
        "use strict";
        var d2 = c2(302).rotr32;
        function e2(a3, b3, c3) {
          return a3 & b3 ^ a3 & c3 ^ b3 & c3;
        }
        b2.ft_1 = function(a3, b3, c3, d3) {
          var f2;
          return 0 === a3 ? (f2 = b3) & c3 ^ ~f2 & d3 : 1 === a3 || 3 === a3 ? b3 ^ c3 ^ d3 : 2 === a3 ? e2(b3, c3, d3) : void 0;
        }, b2.ch32 = function(a3, b3, c3) {
          return a3 & b3 ^ ~a3 & c3;
        }, b2.maj32 = e2, b2.p32 = function(a3, b3, c3) {
          return a3 ^ b3 ^ c3;
        }, b2.s0_256 = function(a3) {
          return d2(a3, 2) ^ d2(a3, 13) ^ d2(a3, 22);
        }, b2.s1_256 = function(a3) {
          return d2(a3, 6) ^ d2(a3, 11) ^ d2(a3, 25);
        }, b2.g0_256 = function(a3) {
          return d2(a3, 7) ^ d2(a3, 18) ^ a3 >>> 3;
        }, b2.g1_256 = function(a3) {
          return d2(a3, 17) ^ d2(a3, 19) ^ a3 >>> 10;
        };
      }, 302: (a2, b2, c2) => {
        "use strict";
        var d2 = c2(551);
        function e2(a3) {
          return (a3 >>> 24 | a3 >>> 8 & 65280 | a3 << 8 & 16711680 | (255 & a3) << 24) >>> 0;
        }
        function f2(a3) {
          return 1 === a3.length ? "0" + a3 : a3;
        }
        function g(a3) {
          if (7 === a3.length) return "0" + a3;
          if (6 === a3.length) return "00" + a3;
          if (5 === a3.length) return "000" + a3;
          if (4 === a3.length) return "0000" + a3;
          if (3 === a3.length) return "00000" + a3;
          else if (2 === a3.length) return "000000" + a3;
          else if (1 === a3.length) return "0000000" + a3;
          else return a3;
        }
        b2.inherits = c2(638), b2.toArray = function(a3, b3) {
          if (Array.isArray(a3)) return a3.slice();
          if (!a3) return [];
          var c3 = [];
          if ("string" == typeof a3) if (b3) {
            if ("hex" === b3) for ((a3 = a3.replace(/[^a-z0-9]+/gi, "")).length % 2 != 0 && (a3 = "0" + a3), e3 = 0; e3 < a3.length; e3 += 2) c3.push(parseInt(a3[e3] + a3[e3 + 1], 16));
          } else for (var d3 = 0, e3 = 0; e3 < a3.length; e3++) {
            var f3, g2, h = a3.charCodeAt(e3);
            h < 128 ? c3[d3++] = h : (h < 2048 ? c3[d3++] = h >> 6 | 192 : ((f3 = a3, g2 = e3, (64512 & f3.charCodeAt(g2)) != 55296 || g2 < 0 || g2 + 1 >= f3.length ? 1 : (64512 & f3.charCodeAt(g2 + 1)) != 56320) ? c3[d3++] = h >> 12 | 224 : (h = 65536 + ((1023 & h) << 10) + (1023 & a3.charCodeAt(++e3)), c3[d3++] = h >> 18 | 240, c3[d3++] = h >> 12 & 63 | 128), c3[d3++] = h >> 6 & 63 | 128), c3[d3++] = 63 & h | 128);
          }
          else for (e3 = 0; e3 < a3.length; e3++) c3[e3] = 0 | a3[e3];
          return c3;
        }, b2.toHex = function(a3) {
          for (var b3 = "", c3 = 0; c3 < a3.length; c3++) b3 += f2(a3[c3].toString(16));
          return b3;
        }, b2.htonl = e2, b2.toHex32 = function(a3, b3) {
          for (var c3 = "", d3 = 0; d3 < a3.length; d3++) {
            var f3 = a3[d3];
            "little" === b3 && (f3 = e2(f3)), c3 += g(f3.toString(16));
          }
          return c3;
        }, b2.zero2 = f2, b2.zero8 = g, b2.join32 = function(a3, b3, c3, e3) {
          var f3, g2 = c3 - b3;
          d2(g2 % 4 == 0);
          for (var h = Array(g2 / 4), i = 0, j = b3; i < h.length; i++, j += 4) f3 = "big" === e3 ? a3[j] << 24 | a3[j + 1] << 16 | a3[j + 2] << 8 | a3[j + 3] : a3[j + 3] << 24 | a3[j + 2] << 16 | a3[j + 1] << 8 | a3[j], h[i] = f3 >>> 0;
          return h;
        }, b2.split32 = function(a3, b3) {
          for (var c3 = Array(4 * a3.length), d3 = 0, e3 = 0; d3 < a3.length; d3++, e3 += 4) {
            var f3 = a3[d3];
            "big" === b3 ? (c3[e3] = f3 >>> 24, c3[e3 + 1] = f3 >>> 16 & 255, c3[e3 + 2] = f3 >>> 8 & 255, c3[e3 + 3] = 255 & f3) : (c3[e3 + 3] = f3 >>> 24, c3[e3 + 2] = f3 >>> 16 & 255, c3[e3 + 1] = f3 >>> 8 & 255, c3[e3] = 255 & f3);
          }
          return c3;
        }, b2.rotr32 = function(a3, b3) {
          return a3 >>> b3 | a3 << 32 - b3;
        }, b2.rotl32 = function(a3, b3) {
          return a3 << b3 | a3 >>> 32 - b3;
        }, b2.sum32 = function(a3, b3) {
          return a3 + b3 >>> 0;
        }, b2.sum32_3 = function(a3, b3, c3) {
          return a3 + b3 + c3 >>> 0;
        }, b2.sum32_4 = function(a3, b3, c3, d3) {
          return a3 + b3 + c3 + d3 >>> 0;
        }, b2.sum32_5 = function(a3, b3, c3, d3, e3) {
          return a3 + b3 + c3 + d3 + e3 >>> 0;
        }, b2.sum64 = function(a3, b3, c3, d3) {
          var e3 = a3[b3], f3 = d3 + a3[b3 + 1] >>> 0;
          a3[b3] = +(f3 < d3) + c3 + e3 >>> 0, a3[b3 + 1] = f3;
        }, b2.sum64_hi = function(a3, b3, c3, d3) {
          return +(b3 + d3 >>> 0 < b3) + a3 + c3 >>> 0;
        }, b2.sum64_lo = function(a3, b3, c3, d3) {
          return b3 + d3 >>> 0;
        }, b2.sum64_4_hi = function(a3, b3, c3, d3, e3, f3, g2, h) {
          var i, j = b3;
          return a3 + c3 + e3 + g2 + (i = 0 + +((j = j + d3 >>> 0) < b3) + +((j = j + f3 >>> 0) < f3) + +((j = j + h >>> 0) < h)) >>> 0;
        }, b2.sum64_4_lo = function(a3, b3, c3, d3, e3, f3, g2, h) {
          return b3 + d3 + f3 + h >>> 0;
        }, b2.sum64_5_hi = function(a3, b3, c3, d3, e3, f3, g2, h, i, j) {
          var k, l = b3;
          return a3 + c3 + e3 + g2 + i + (k = 0 + +((l = l + d3 >>> 0) < b3) + +((l = l + f3 >>> 0) < f3) + +((l = l + h >>> 0) < h) + +((l = l + j >>> 0) < j)) >>> 0;
        }, b2.sum64_5_lo = function(a3, b3, c3, d3, e3, f3, g2, h, i, j) {
          return b3 + d3 + f3 + h + j >>> 0;
        }, b2.rotr64_hi = function(a3, b3, c3) {
          return (b3 << 32 - c3 | a3 >>> c3) >>> 0;
        }, b2.rotr64_lo = function(a3, b3, c3) {
          return (a3 << 32 - c3 | b3 >>> c3) >>> 0;
        }, b2.shr64_hi = function(a3, b3, c3) {
          return a3 >>> c3;
        }, b2.shr64_lo = function(a3, b3, c3) {
          return (a3 << 32 - c3 | b3 >>> c3) >>> 0;
        };
      }, 638: (a2) => {
        "function" == typeof Object.create ? a2.exports = function(a3, b2) {
          b2 && (a3.super_ = b2, a3.prototype = Object.create(b2.prototype, { constructor: { value: a3, enumerable: false, writable: true, configurable: true } }));
        } : a2.exports = function(a3, b2) {
          if (b2) {
            a3.super_ = b2;
            var c2 = function() {
            };
            c2.prototype = b2.prototype, a3.prototype = new c2(), a3.prototype.constructor = a3;
          }
        };
      }, 551: (a2) => {
        function b2(a3, b3) {
          if (!a3) throw Error(b3 || "Assertion failed");
        }
        a2.exports = b2, b2.equal = function(a3, b3, c2) {
          if (a3 != b3) throw Error(c2 || "Assertion failed: " + a3 + " != " + b3);
        };
      } }, e = {};
      function f(a2) {
        var b2 = e[a2];
        if (void 0 !== b2) return b2.exports;
        var c2 = e[a2] = { exports: {} }, g = true;
        try {
          d[a2](c2, c2.exports, f), g = false;
        } finally {
          g && delete e[a2];
        }
        return c2.exports;
      }
      f.ab = "/ROOT/node_modules/next/dist/compiled/hash.js/sha256/", b.exports = f(563);
    }, 99734, (a, b, c) => {
      (() => {
        "use strict";
        let a2, c2, d, e, f;
        var g = { 234: (a3) => {
          var b2 = Object.prototype.hasOwnProperty, c3 = "~";
          function d2() {
          }
          function e2(a4, b3, c4) {
            this.fn = a4, this.context = b3, this.once = c4 || false;
          }
          function f2(a4, b3, d3, f3, g3) {
            if ("function" != typeof d3) throw TypeError("The listener must be a function");
            var h3 = new e2(d3, f3 || a4, g3), i2 = c3 ? c3 + b3 : b3;
            return a4._events[i2] ? a4._events[i2].fn ? a4._events[i2] = [a4._events[i2], h3] : a4._events[i2].push(h3) : (a4._events[i2] = h3, a4._eventsCount++), a4;
          }
          function g2(a4, b3) {
            0 == --a4._eventsCount ? a4._events = new d2() : delete a4._events[b3];
          }
          function h2() {
            this._events = new d2(), this._eventsCount = 0;
          }
          Object.create && (d2.prototype = /* @__PURE__ */ Object.create(null), new d2().__proto__ || (c3 = false)), h2.prototype.eventNames = function() {
            var a4, d3, e3 = [];
            if (0 === this._eventsCount) return e3;
            for (d3 in a4 = this._events) b2.call(a4, d3) && e3.push(c3 ? d3.slice(1) : d3);
            return Object.getOwnPropertySymbols ? e3.concat(Object.getOwnPropertySymbols(a4)) : e3;
          }, h2.prototype.listeners = function(a4) {
            var b3 = c3 ? c3 + a4 : a4, d3 = this._events[b3];
            if (!d3) return [];
            if (d3.fn) return [d3.fn];
            for (var e3 = 0, f3 = d3.length, g3 = Array(f3); e3 < f3; e3++) g3[e3] = d3[e3].fn;
            return g3;
          }, h2.prototype.listenerCount = function(a4) {
            var b3 = c3 ? c3 + a4 : a4, d3 = this._events[b3];
            return d3 ? d3.fn ? 1 : d3.length : 0;
          }, h2.prototype.emit = function(a4, b3, d3, e3, f3, g3) {
            var h3 = c3 ? c3 + a4 : a4;
            if (!this._events[h3]) return false;
            var i2, j2, k = this._events[h3], l = arguments.length;
            if (k.fn) {
              switch (k.once && this.removeListener(a4, k.fn, void 0, true), l) {
                case 1:
                  return k.fn.call(k.context), true;
                case 2:
                  return k.fn.call(k.context, b3), true;
                case 3:
                  return k.fn.call(k.context, b3, d3), true;
                case 4:
                  return k.fn.call(k.context, b3, d3, e3), true;
                case 5:
                  return k.fn.call(k.context, b3, d3, e3, f3), true;
                case 6:
                  return k.fn.call(k.context, b3, d3, e3, f3, g3), true;
              }
              for (j2 = 1, i2 = Array(l - 1); j2 < l; j2++) i2[j2 - 1] = arguments[j2];
              k.fn.apply(k.context, i2);
            } else {
              var m, n = k.length;
              for (j2 = 0; j2 < n; j2++) switch (k[j2].once && this.removeListener(a4, k[j2].fn, void 0, true), l) {
                case 1:
                  k[j2].fn.call(k[j2].context);
                  break;
                case 2:
                  k[j2].fn.call(k[j2].context, b3);
                  break;
                case 3:
                  k[j2].fn.call(k[j2].context, b3, d3);
                  break;
                case 4:
                  k[j2].fn.call(k[j2].context, b3, d3, e3);
                  break;
                default:
                  if (!i2) for (m = 1, i2 = Array(l - 1); m < l; m++) i2[m - 1] = arguments[m];
                  k[j2].fn.apply(k[j2].context, i2);
              }
            }
            return true;
          }, h2.prototype.on = function(a4, b3, c4) {
            return f2(this, a4, b3, c4, false);
          }, h2.prototype.once = function(a4, b3, c4) {
            return f2(this, a4, b3, c4, true);
          }, h2.prototype.removeListener = function(a4, b3, d3, e3) {
            var f3 = c3 ? c3 + a4 : a4;
            if (!this._events[f3]) return this;
            if (!b3) return g2(this, f3), this;
            var h3 = this._events[f3];
            if (h3.fn) h3.fn !== b3 || e3 && !h3.once || d3 && h3.context !== d3 || g2(this, f3);
            else {
              for (var i2 = 0, j2 = [], k = h3.length; i2 < k; i2++) (h3[i2].fn !== b3 || e3 && !h3[i2].once || d3 && h3[i2].context !== d3) && j2.push(h3[i2]);
              j2.length ? this._events[f3] = 1 === j2.length ? j2[0] : j2 : g2(this, f3);
            }
            return this;
          }, h2.prototype.removeAllListeners = function(a4) {
            var b3;
            return a4 ? (b3 = c3 ? c3 + a4 : a4, this._events[b3] && g2(this, b3)) : (this._events = new d2(), this._eventsCount = 0), this;
          }, h2.prototype.off = h2.prototype.removeListener, h2.prototype.addListener = h2.prototype.on, h2.prefixed = c3, h2.EventEmitter = h2, a3.exports = h2;
        }, 274: (a3) => {
          a3.exports = (a4, b2) => (b2 = b2 || (() => {
          }), a4.then((a5) => new Promise((a6) => {
            a6(b2());
          }).then(() => a5), (a5) => new Promise((a6) => {
            a6(b2());
          }).then(() => {
            throw a5;
          })));
        }, 294: (a3, b2) => {
          Object.defineProperty(b2, "__esModule", { value: true }), b2.default = function(a4, b3, c3) {
            let d2 = 0, e2 = a4.length;
            for (; e2 > 0; ) {
              let f2 = e2 / 2 | 0, g2 = d2 + f2;
              0 >= c3(a4[g2], b3) ? (d2 = ++g2, e2 -= f2 + 1) : e2 = f2;
            }
            return d2;
          };
        }, 838: (a3, b2, c3) => {
          Object.defineProperty(b2, "__esModule", { value: true });
          let d2 = c3(294);
          b2.default = class {
            constructor() {
              this._queue = [];
            }
            enqueue(a4, b3) {
              let c4 = { priority: (b3 = Object.assign({ priority: 0 }, b3)).priority, run: a4 };
              if (this.size && this._queue[this.size - 1].priority >= b3.priority) return void this._queue.push(c4);
              let e2 = d2.default(this._queue, c4, (a5, b4) => b4.priority - a5.priority);
              this._queue.splice(e2, 0, c4);
            }
            dequeue() {
              let a4 = this._queue.shift();
              return null == a4 ? void 0 : a4.run;
            }
            filter(a4) {
              return this._queue.filter((b3) => b3.priority === a4.priority).map((a5) => a5.run);
            }
            get size() {
              return this._queue.length;
            }
          };
        }, 138: (a3, b2, c3) => {
          let d2 = c3(274);
          class e2 extends Error {
            constructor(a4) {
              super(a4), this.name = "TimeoutError";
            }
          }
          let f2 = (a4, b3, c4) => new Promise((f3, g2) => {
            if ("number" != typeof b3 || b3 < 0) throw TypeError("Expected `milliseconds` to be a positive number");
            if (1 / 0 === b3) return void f3(a4);
            let h2 = setTimeout(() => {
              if ("function" == typeof c4) {
                try {
                  f3(c4());
                } catch (a5) {
                  g2(a5);
                }
                return;
              }
              let d3 = "string" == typeof c4 ? c4 : `Promise timed out after ${b3} milliseconds`, h3 = c4 instanceof Error ? c4 : new e2(d3);
              "function" == typeof a4.cancel && a4.cancel(), g2(h3);
            }, b3);
            d2(a4.then(f3, g2), () => {
              clearTimeout(h2);
            });
          });
          a3.exports = f2, a3.exports.default = f2, a3.exports.TimeoutError = e2;
        } }, h = {};
        function i(a3) {
          var b2 = h[a3];
          if (void 0 !== b2) return b2.exports;
          var c3 = h[a3] = { exports: {} }, d2 = true;
          try {
            g[a3](c3, c3.exports, i), d2 = false;
          } finally {
            d2 && delete h[a3];
          }
          return c3.exports;
        }
        i.ab = "/ROOT/node_modules/next/dist/compiled/p-queue/";
        var j = {};
        Object.defineProperty(j, "__esModule", { value: true }), a2 = i(234), c2 = i(138), d = i(838), e = () => {
        }, f = new c2.TimeoutError(), j.default = class extends a2 {
          constructor(a3) {
            var b2, c3, f2, g2;
            if (super(), this._intervalCount = 0, this._intervalEnd = 0, this._pendingCount = 0, this._resolveEmpty = e, this._resolveIdle = e, !("number" == typeof (a3 = Object.assign({ carryoverConcurrencyCount: false, intervalCap: 1 / 0, interval: 0, concurrency: 1 / 0, autoStart: true, queueClass: d.default }, a3)).intervalCap && a3.intervalCap >= 1)) throw TypeError(`Expected \`intervalCap\` to be a number from 1 and up, got \`${null != (c3 = null == (b2 = a3.intervalCap) ? void 0 : b2.toString()) ? c3 : ""}\` (${typeof a3.intervalCap})`);
            if (void 0 === a3.interval || !(Number.isFinite(a3.interval) && a3.interval >= 0)) throw TypeError(`Expected \`interval\` to be a finite number >= 0, got \`${null != (g2 = null == (f2 = a3.interval) ? void 0 : f2.toString()) ? g2 : ""}\` (${typeof a3.interval})`);
            this._carryoverConcurrencyCount = a3.carryoverConcurrencyCount, this._isIntervalIgnored = 1 / 0 === a3.intervalCap || 0 === a3.interval, this._intervalCap = a3.intervalCap, this._interval = a3.interval, this._queue = new a3.queueClass(), this._queueClass = a3.queueClass, this.concurrency = a3.concurrency, this._timeout = a3.timeout, this._throwOnTimeout = true === a3.throwOnTimeout, this._isPaused = false === a3.autoStart;
          }
          get _doesIntervalAllowAnother() {
            return this._isIntervalIgnored || this._intervalCount < this._intervalCap;
          }
          get _doesConcurrentAllowAnother() {
            return this._pendingCount < this._concurrency;
          }
          _next() {
            this._pendingCount--, this._tryToStartAnother(), this.emit("next");
          }
          _resolvePromises() {
            this._resolveEmpty(), this._resolveEmpty = e, 0 === this._pendingCount && (this._resolveIdle(), this._resolveIdle = e, this.emit("idle"));
          }
          _onResumeInterval() {
            this._onInterval(), this._initializeIntervalIfNeeded(), this._timeoutId = void 0;
          }
          _isIntervalPaused() {
            let a3 = Date.now();
            if (void 0 === this._intervalId) {
              let b2 = this._intervalEnd - a3;
              if (!(b2 < 0)) return void 0 === this._timeoutId && (this._timeoutId = setTimeout(() => {
                this._onResumeInterval();
              }, b2)), true;
              this._intervalCount = this._carryoverConcurrencyCount ? this._pendingCount : 0;
            }
            return false;
          }
          _tryToStartAnother() {
            if (0 === this._queue.size) return this._intervalId && clearInterval(this._intervalId), this._intervalId = void 0, this._resolvePromises(), false;
            if (!this._isPaused) {
              let a3 = !this._isIntervalPaused();
              if (this._doesIntervalAllowAnother && this._doesConcurrentAllowAnother) {
                let b2 = this._queue.dequeue();
                return !!b2 && (this.emit("active"), b2(), a3 && this._initializeIntervalIfNeeded(), true);
              }
            }
            return false;
          }
          _initializeIntervalIfNeeded() {
            this._isIntervalIgnored || void 0 !== this._intervalId || (this._intervalId = setInterval(() => {
              this._onInterval();
            }, this._interval), this._intervalEnd = Date.now() + this._interval);
          }
          _onInterval() {
            0 === this._intervalCount && 0 === this._pendingCount && this._intervalId && (clearInterval(this._intervalId), this._intervalId = void 0), this._intervalCount = this._carryoverConcurrencyCount ? this._pendingCount : 0, this._processQueue();
          }
          _processQueue() {
            for (; this._tryToStartAnother(); ) ;
          }
          get concurrency() {
            return this._concurrency;
          }
          set concurrency(a3) {
            if (!("number" == typeof a3 && a3 >= 1)) throw TypeError(`Expected \`concurrency\` to be a number from 1 and up, got \`${a3}\` (${typeof a3})`);
            this._concurrency = a3, this._processQueue();
          }
          async add(a3, b2 = {}) {
            return new Promise((d2, e2) => {
              let g2 = async () => {
                this._pendingCount++, this._intervalCount++;
                try {
                  let g3 = void 0 === this._timeout && void 0 === b2.timeout ? a3() : c2.default(Promise.resolve(a3()), void 0 === b2.timeout ? this._timeout : b2.timeout, () => {
                    (void 0 === b2.throwOnTimeout ? this._throwOnTimeout : b2.throwOnTimeout) && e2(f);
                  });
                  d2(await g3);
                } catch (a4) {
                  e2(a4);
                }
                this._next();
              };
              this._queue.enqueue(g2, b2), this._tryToStartAnother(), this.emit("add");
            });
          }
          async addAll(a3, b2) {
            return Promise.all(a3.map(async (a4) => this.add(a4, b2)));
          }
          start() {
            return this._isPaused && (this._isPaused = false, this._processQueue()), this;
          }
          pause() {
            this._isPaused = true;
          }
          clear() {
            this._queue = new this._queueClass();
          }
          async onEmpty() {
            if (0 !== this._queue.size) return new Promise((a3) => {
              let b2 = this._resolveEmpty;
              this._resolveEmpty = () => {
                b2(), a3();
              };
            });
          }
          async onIdle() {
            if (0 !== this._pendingCount || 0 !== this._queue.size) return new Promise((a3) => {
              let b2 = this._resolveIdle;
              this._resolveIdle = () => {
                b2(), a3();
              };
            });
          }
          get size() {
            return this._queue.size;
          }
          sizeBy(a3) {
            return this._queue.filter(a3).length;
          }
          get pending() {
            return this._pendingCount;
          }
          get isPaused() {
            return this._isPaused;
          }
          get timeout() {
            return this._timeout;
          }
          set timeout(a3) {
            this._timeout = a3;
          }
        }, b.exports = j;
      })();
    }, 54846, (a, b, c) => {
      !(function() {
        "use strict";
        var a2 = { 431: function(a3) {
          function b2(a4) {
            if ("string" != typeof a4) throw TypeError("Path must be a string. Received " + JSON.stringify(a4));
          }
          function c3(a4, b3) {
            for (var c4, d3 = "", e = 0, f = -1, g = 0, h = 0; h <= a4.length; ++h) {
              if (h < a4.length) c4 = a4.charCodeAt(h);
              else if (47 === c4) break;
              else c4 = 47;
              if (47 === c4) {
                if (f === h - 1 || 1 === g) ;
                else if (f !== h - 1 && 2 === g) {
                  if (d3.length < 2 || 2 !== e || 46 !== d3.charCodeAt(d3.length - 1) || 46 !== d3.charCodeAt(d3.length - 2)) {
                    if (d3.length > 2) {
                      var i = d3.lastIndexOf("/");
                      if (i !== d3.length - 1) {
                        -1 === i ? (d3 = "", e = 0) : e = (d3 = d3.slice(0, i)).length - 1 - d3.lastIndexOf("/"), f = h, g = 0;
                        continue;
                      }
                    } else if (2 === d3.length || 1 === d3.length) {
                      d3 = "", e = 0, f = h, g = 0;
                      continue;
                    }
                  }
                  b3 && (d3.length > 0 ? d3 += "/.." : d3 = "..", e = 2);
                } else d3.length > 0 ? d3 += "/" + a4.slice(f + 1, h) : d3 = a4.slice(f + 1, h), e = h - f - 1;
                f = h, g = 0;
              } else 46 === c4 && -1 !== g ? ++g : g = -1;
            }
            return d3;
          }
          var d2 = { resolve: function() {
            for (var a4, d3, e = "", f = false, g = arguments.length - 1; g >= -1 && !f; g--) g >= 0 ? d3 = arguments[g] : (void 0 === a4 && (a4 = ""), d3 = a4), b2(d3), 0 !== d3.length && (e = d3 + "/" + e, f = 47 === d3.charCodeAt(0));
            if (e = c3(e, !f), f) if (e.length > 0) return "/" + e;
            else return "/";
            return e.length > 0 ? e : ".";
          }, normalize: function(a4) {
            if (b2(a4), 0 === a4.length) return ".";
            var d3 = 47 === a4.charCodeAt(0), e = 47 === a4.charCodeAt(a4.length - 1);
            return (0 !== (a4 = c3(a4, !d3)).length || d3 || (a4 = "."), a4.length > 0 && e && (a4 += "/"), d3) ? "/" + a4 : a4;
          }, isAbsolute: function(a4) {
            return b2(a4), a4.length > 0 && 47 === a4.charCodeAt(0);
          }, join: function() {
            if (0 == arguments.length) return ".";
            for (var a4, c4 = 0; c4 < arguments.length; ++c4) {
              var e = arguments[c4];
              b2(e), e.length > 0 && (void 0 === a4 ? a4 = e : a4 += "/" + e);
            }
            return void 0 === a4 ? "." : d2.normalize(a4);
          }, relative: function(a4, c4) {
            if (b2(a4), b2(c4), a4 === c4 || (a4 = d2.resolve(a4)) === (c4 = d2.resolve(c4))) return "";
            for (var e = 1; e < a4.length && 47 === a4.charCodeAt(e); ++e) ;
            for (var f = a4.length, g = f - e, h = 1; h < c4.length && 47 === c4.charCodeAt(h); ++h) ;
            for (var i = c4.length - h, j = g < i ? g : i, k = -1, l = 0; l <= j; ++l) {
              if (l === j) {
                if (i > j) {
                  if (47 === c4.charCodeAt(h + l)) return c4.slice(h + l + 1);
                  else if (0 === l) return c4.slice(h + l);
                } else g > j && (47 === a4.charCodeAt(e + l) ? k = l : 0 === l && (k = 0));
                break;
              }
              var m = a4.charCodeAt(e + l);
              if (m !== c4.charCodeAt(h + l)) break;
              47 === m && (k = l);
            }
            var n = "";
            for (l = e + k + 1; l <= f; ++l) (l === f || 47 === a4.charCodeAt(l)) && (0 === n.length ? n += ".." : n += "/..");
            return n.length > 0 ? n + c4.slice(h + k) : (h += k, 47 === c4.charCodeAt(h) && ++h, c4.slice(h));
          }, _makeLong: function(a4) {
            return a4;
          }, dirname: function(a4) {
            if (b2(a4), 0 === a4.length) return ".";
            for (var c4 = a4.charCodeAt(0), d3 = 47 === c4, e = -1, f = true, g = a4.length - 1; g >= 1; --g) if (47 === (c4 = a4.charCodeAt(g))) {
              if (!f) {
                e = g;
                break;
              }
            } else f = false;
            return -1 === e ? d3 ? "/" : "." : d3 && 1 === e ? "//" : a4.slice(0, e);
          }, basename: function(a4, c4) {
            if (void 0 !== c4 && "string" != typeof c4) throw TypeError('"ext" argument must be a string');
            b2(a4);
            var d3, e = 0, f = -1, g = true;
            if (void 0 !== c4 && c4.length > 0 && c4.length <= a4.length) {
              if (c4.length === a4.length && c4 === a4) return "";
              var h = c4.length - 1, i = -1;
              for (d3 = a4.length - 1; d3 >= 0; --d3) {
                var j = a4.charCodeAt(d3);
                if (47 === j) {
                  if (!g) {
                    e = d3 + 1;
                    break;
                  }
                } else -1 === i && (g = false, i = d3 + 1), h >= 0 && (j === c4.charCodeAt(h) ? -1 == --h && (f = d3) : (h = -1, f = i));
              }
              return e === f ? f = i : -1 === f && (f = a4.length), a4.slice(e, f);
            }
            for (d3 = a4.length - 1; d3 >= 0; --d3) if (47 === a4.charCodeAt(d3)) {
              if (!g) {
                e = d3 + 1;
                break;
              }
            } else -1 === f && (g = false, f = d3 + 1);
            return -1 === f ? "" : a4.slice(e, f);
          }, extname: function(a4) {
            b2(a4);
            for (var c4 = -1, d3 = 0, e = -1, f = true, g = 0, h = a4.length - 1; h >= 0; --h) {
              var i = a4.charCodeAt(h);
              if (47 === i) {
                if (!f) {
                  d3 = h + 1;
                  break;
                }
                continue;
              }
              -1 === e && (f = false, e = h + 1), 46 === i ? -1 === c4 ? c4 = h : 1 !== g && (g = 1) : -1 !== c4 && (g = -1);
            }
            return -1 === c4 || -1 === e || 0 === g || 1 === g && c4 === e - 1 && c4 === d3 + 1 ? "" : a4.slice(c4, e);
          }, format: function(a4) {
            var b3, c4;
            if (null === a4 || "object" != typeof a4) throw TypeError('The "pathObject" argument must be of type Object. Received type ' + typeof a4);
            return b3 = a4.dir || a4.root, c4 = a4.base || (a4.name || "") + (a4.ext || ""), b3 ? b3 === a4.root ? b3 + c4 : b3 + "/" + c4 : c4;
          }, parse: function(a4) {
            b2(a4);
            var c4, d3 = { root: "", dir: "", base: "", ext: "", name: "" };
            if (0 === a4.length) return d3;
            var e = a4.charCodeAt(0), f = 47 === e;
            f ? (d3.root = "/", c4 = 1) : c4 = 0;
            for (var g = -1, h = 0, i = -1, j = true, k = a4.length - 1, l = 0; k >= c4; --k) {
              if (47 === (e = a4.charCodeAt(k))) {
                if (!j) {
                  h = k + 1;
                  break;
                }
                continue;
              }
              -1 === i && (j = false, i = k + 1), 46 === e ? -1 === g ? g = k : 1 !== l && (l = 1) : -1 !== g && (l = -1);
            }
            return -1 === g || -1 === i || 0 === l || 1 === l && g === i - 1 && g === h + 1 ? -1 !== i && (0 === h && f ? d3.base = d3.name = a4.slice(1, i) : d3.base = d3.name = a4.slice(h, i)) : (0 === h && f ? (d3.name = a4.slice(1, g), d3.base = a4.slice(1, i)) : (d3.name = a4.slice(h, g), d3.base = a4.slice(h, i)), d3.ext = a4.slice(g, i)), h > 0 ? d3.dir = a4.slice(0, h - 1) : f && (d3.dir = "/"), d3;
          }, sep: "/", delimiter: ":", win32: null, posix: null };
          d2.posix = d2, a3.exports = d2;
        } }, c2 = {};
        function d(b2) {
          var e = c2[b2];
          if (void 0 !== e) return e.exports;
          var f = c2[b2] = { exports: {} }, g = true;
          try {
            a2[b2](f, f.exports, d), g = false;
          } finally {
            g && delete c2[b2];
          }
          return f.exports;
        }
        d.ab = "/ROOT/node_modules/next/dist/compiled/path-browserify/", b.exports = d(431);
      })();
    }, 67914, (a, b, c) => {
      (() => {
        "use strict";
        "u" > typeof __nccwpck_require__ && (__nccwpck_require__.ab = "/ROOT/node_modules/next/dist/compiled/path-to-regexp/");
        var a2 = {};
        (() => {
          function b2(a3, b3) {
            void 0 === b3 && (b3 = {});
            for (var c3 = (function(a4) {
              for (var b4 = [], c4 = 0; c4 < a4.length; ) {
                var d3 = a4[c4];
                if ("*" === d3 || "+" === d3 || "?" === d3) {
                  b4.push({ type: "MODIFIER", index: c4, value: a4[c4++] });
                  continue;
                }
                if ("\\" === d3) {
                  b4.push({ type: "ESCAPED_CHAR", index: c4++, value: a4[c4++] });
                  continue;
                }
                if ("{" === d3) {
                  b4.push({ type: "OPEN", index: c4, value: a4[c4++] });
                  continue;
                }
                if ("}" === d3) {
                  b4.push({ type: "CLOSE", index: c4, value: a4[c4++] });
                  continue;
                }
                if (":" === d3) {
                  for (var e2 = "", f3 = c4 + 1; f3 < a4.length; ) {
                    var g3 = a4.charCodeAt(f3);
                    if (g3 >= 48 && g3 <= 57 || g3 >= 65 && g3 <= 90 || g3 >= 97 && g3 <= 122 || 95 === g3) {
                      e2 += a4[f3++];
                      continue;
                    }
                    break;
                  }
                  if (!e2) throw TypeError("Missing parameter name at ".concat(c4));
                  b4.push({ type: "NAME", index: c4, value: e2 }), c4 = f3;
                  continue;
                }
                if ("(" === d3) {
                  var h3 = 1, i2 = "", f3 = c4 + 1;
                  if ("?" === a4[f3]) throw TypeError('Pattern cannot start with "?" at '.concat(f3));
                  for (; f3 < a4.length; ) {
                    if ("\\" === a4[f3]) {
                      i2 += a4[f3++] + a4[f3++];
                      continue;
                    }
                    if (")" === a4[f3]) {
                      if (0 == --h3) {
                        f3++;
                        break;
                      }
                    } else if ("(" === a4[f3] && (h3++, "?" !== a4[f3 + 1])) throw TypeError("Capturing groups are not allowed at ".concat(f3));
                    i2 += a4[f3++];
                  }
                  if (h3) throw TypeError("Unbalanced pattern at ".concat(c4));
                  if (!i2) throw TypeError("Missing pattern at ".concat(c4));
                  b4.push({ type: "PATTERN", index: c4, value: i2 }), c4 = f3;
                  continue;
                }
                b4.push({ type: "CHAR", index: c4, value: a4[c4++] });
              }
              return b4.push({ type: "END", index: c4, value: "" }), b4;
            })(a3), d2 = b3.prefixes, f2 = void 0 === d2 ? "./" : d2, g2 = b3.delimiter, h2 = void 0 === g2 ? "/#?" : g2, i = [], j = 0, k = 0, l = "", m = function(a4) {
              if (k < c3.length && c3[k].type === a4) return c3[k++].value;
            }, n = function(a4) {
              var b4 = m(a4);
              if (void 0 !== b4) return b4;
              var d3 = c3[k], e2 = d3.type, f3 = d3.index;
              throw TypeError("Unexpected ".concat(e2, " at ").concat(f3, ", expected ").concat(a4));
            }, o = function() {
              for (var a4, b4 = ""; a4 = m("CHAR") || m("ESCAPED_CHAR"); ) b4 += a4;
              return b4;
            }, p = function(a4) {
              for (var b4 = 0; b4 < h2.length; b4++) {
                var c4 = h2[b4];
                if (a4.indexOf(c4) > -1) return true;
              }
              return false;
            }, q = function(a4) {
              var b4 = i[i.length - 1], c4 = a4 || (b4 && "string" == typeof b4 ? b4 : "");
              if (b4 && !c4) throw TypeError('Must have text between two parameters, missing text after "'.concat(b4.name, '"'));
              return !c4 || p(c4) ? "[^".concat(e(h2), "]+?") : "(?:(?!".concat(e(c4), ")[^").concat(e(h2), "])+?");
            }; k < c3.length; ) {
              var r = m("CHAR"), s = m("NAME"), t = m("PATTERN");
              if (s || t) {
                var u = r || "";
                -1 === f2.indexOf(u) && (l += u, u = ""), l && (i.push(l), l = ""), i.push({ name: s || j++, prefix: u, suffix: "", pattern: t || q(u), modifier: m("MODIFIER") || "" });
                continue;
              }
              var v = r || m("ESCAPED_CHAR");
              if (v) {
                l += v;
                continue;
              }
              if (l && (i.push(l), l = ""), m("OPEN")) {
                var u = o(), w = m("NAME") || "", x = m("PATTERN") || "", y = o();
                n("CLOSE"), i.push({ name: w || (x ? j++ : ""), pattern: w && !x ? q(u) : x, prefix: u, suffix: y, modifier: m("MODIFIER") || "" });
                continue;
              }
              n("END");
            }
            return i;
          }
          function c2(a3, b3) {
            void 0 === b3 && (b3 = {});
            var c3 = f(b3), d2 = b3.encode, e2 = void 0 === d2 ? function(a4) {
              return a4;
            } : d2, g2 = b3.validate, h2 = void 0 === g2 || g2, i = a3.map(function(a4) {
              if ("object" == typeof a4) return new RegExp("^(?:".concat(a4.pattern, ")$"), c3);
            });
            return function(b4) {
              for (var c4 = "", d3 = 0; d3 < a3.length; d3++) {
                var f2 = a3[d3];
                if ("string" == typeof f2) {
                  c4 += f2;
                  continue;
                }
                var g3 = b4 ? b4[f2.name] : void 0, j = "?" === f2.modifier || "*" === f2.modifier, k = "*" === f2.modifier || "+" === f2.modifier;
                if (Array.isArray(g3)) {
                  if (!k) throw TypeError('Expected "'.concat(f2.name, '" to not repeat, but got an array'));
                  if (0 === g3.length) {
                    if (j) continue;
                    throw TypeError('Expected "'.concat(f2.name, '" to not be empty'));
                  }
                  for (var l = 0; l < g3.length; l++) {
                    var m = e2(g3[l], f2);
                    if (h2 && !i[d3].test(m)) throw TypeError('Expected all "'.concat(f2.name, '" to match "').concat(f2.pattern, '", but got "').concat(m, '"'));
                    c4 += f2.prefix + m + f2.suffix;
                  }
                  continue;
                }
                if ("string" == typeof g3 || "number" == typeof g3) {
                  var m = e2(String(g3), f2);
                  if (h2 && !i[d3].test(m)) throw TypeError('Expected "'.concat(f2.name, '" to match "').concat(f2.pattern, '", but got "').concat(m, '"'));
                  c4 += f2.prefix + m + f2.suffix;
                  continue;
                }
                if (!j) {
                  var n = k ? "an array" : "a string";
                  throw TypeError('Expected "'.concat(f2.name, '" to be ').concat(n));
                }
              }
              return c4;
            };
          }
          function d(a3, b3, c3) {
            void 0 === c3 && (c3 = {});
            var d2 = c3.decode, e2 = void 0 === d2 ? function(a4) {
              return a4;
            } : d2;
            return function(c4) {
              var d3 = a3.exec(c4);
              if (!d3) return false;
              for (var f2 = d3[0], g2 = d3.index, h2 = /* @__PURE__ */ Object.create(null), i = 1; i < d3.length; i++) !(function(a4) {
                if (void 0 !== d3[a4]) {
                  var c5 = b3[a4 - 1];
                  "*" === c5.modifier || "+" === c5.modifier ? h2[c5.name] = d3[a4].split(c5.prefix + c5.suffix).map(function(a5) {
                    return e2(a5, c5);
                  }) : h2[c5.name] = e2(d3[a4], c5);
                }
              })(i);
              return { path: f2, index: g2, params: h2 };
            };
          }
          function e(a3) {
            return a3.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
          }
          function f(a3) {
            return a3 && a3.sensitive ? "" : "i";
          }
          function g(a3, b3, c3) {
            void 0 === c3 && (c3 = {});
            for (var d2 = c3.strict, g2 = void 0 !== d2 && d2, h2 = c3.start, i = c3.end, j = c3.encode, k = void 0 === j ? function(a4) {
              return a4;
            } : j, l = c3.delimiter, m = c3.endsWith, n = "[".concat(e(void 0 === m ? "" : m), "]|$"), o = "[".concat(e(void 0 === l ? "/#?" : l), "]"), p = void 0 === h2 || h2 ? "^" : "", q = 0; q < a3.length; q++) {
              var r = a3[q];
              if ("string" == typeof r) p += e(k(r));
              else {
                var s = e(k(r.prefix)), t = e(k(r.suffix));
                if (r.pattern) if (b3 && b3.push(r), s || t) if ("+" === r.modifier || "*" === r.modifier) {
                  var u = "*" === r.modifier ? "?" : "";
                  p += "(?:".concat(s, "((?:").concat(r.pattern, ")(?:").concat(t).concat(s, "(?:").concat(r.pattern, "))*)").concat(t, ")").concat(u);
                } else p += "(?:".concat(s, "(").concat(r.pattern, ")").concat(t, ")").concat(r.modifier);
                else {
                  if ("+" === r.modifier || "*" === r.modifier) throw TypeError('Can not repeat "'.concat(r.name, '" without a prefix and suffix'));
                  p += "(".concat(r.pattern, ")").concat(r.modifier);
                }
                else p += "(?:".concat(s).concat(t, ")").concat(r.modifier);
              }
            }
            if (void 0 === i || i) g2 || (p += "".concat(o, "?")), p += c3.endsWith ? "(?=".concat(n, ")") : "$";
            else {
              var v = a3[a3.length - 1], w = "string" == typeof v ? o.indexOf(v[v.length - 1]) > -1 : void 0 === v;
              g2 || (p += "(?:".concat(o, "(?=").concat(n, "))?")), w || (p += "(?=".concat(o, "|").concat(n, ")"));
            }
            return new RegExp(p, f(c3));
          }
          function h(a3, c3, d2) {
            if (a3 instanceof RegExp) {
              var e2;
              if (!c3) return a3;
              for (var i = /\((?:\?<(.*?)>)?(?!\?)/g, j = 0, k = i.exec(a3.source); k; ) c3.push({ name: k[1] || j++, prefix: "", suffix: "", modifier: "", pattern: "" }), k = i.exec(a3.source);
              return a3;
            }
            return Array.isArray(a3) ? (e2 = a3.map(function(a4) {
              return h(a4, c3, d2).source;
            }), new RegExp("(?:".concat(e2.join("|"), ")"), f(d2))) : g(b2(a3, d2), c3, d2);
          }
          Object.defineProperty(a2, "__esModule", { value: true }), a2.pathToRegexp = a2.tokensToRegexp = a2.regexpToFunction = a2.match = a2.tokensToFunction = a2.compile = a2.parse = void 0, a2.parse = b2, a2.compile = function(a3, d2) {
            return c2(b2(a3, d2), d2);
          }, a2.tokensToFunction = c2, a2.match = function(a3, b3) {
            var c3 = [];
            return d(h(a3, c3, b3), c3, b3);
          }, a2.regexpToFunction = d, a2.tokensToRegexp = g, a2.pathToRegexp = h;
        })(), b.exports = a2;
      })();
    }, 64445, (a, b, c) => {
      var d = { 943: function(b2, c2) {
        !(function(d2) {
          "use strict";
          var e2 = "function", f2 = "undefined", g = "object", h = "string", i = "major", j = "model", k = "name", l = "type", m = "vendor", n = "version", o = "architecture", p = "console", q = "mobile", r = "tablet", s = "smarttv", t = "wearable", u = "embedded", v = "Amazon", w = "Apple", x = "ASUS", y = "BlackBerry", z = "Browser", A = "Chrome", B = "Firefox", C = "Google", D = "Huawei", E = "Microsoft", F = "Motorola", G = "Opera", H = "Samsung", I = "Sharp", J = "Sony", K = "Xiaomi", L = "Zebra", M = "Facebook", N = "Chromium OS", O = "Mac OS", P = function(a2, b3) {
            var c3 = {};
            for (var d3 in a2) b3[d3] && b3[d3].length % 2 == 0 ? c3[d3] = b3[d3].concat(a2[d3]) : c3[d3] = a2[d3];
            return c3;
          }, Q = function(a2) {
            for (var b3 = {}, c3 = 0; c3 < a2.length; c3++) b3[a2[c3].toUpperCase()] = a2[c3];
            return b3;
          }, R = function(a2, b3) {
            return typeof a2 === h && -1 !== S(b3).indexOf(S(a2));
          }, S = function(a2) {
            return a2.toLowerCase();
          }, T = function(a2, b3) {
            if (typeof a2 === h) return a2 = a2.replace(/^\s\s*/, ""), typeof b3 === f2 ? a2 : a2.substring(0, 350);
          }, U = function(a2, b3) {
            for (var c3, d3, f3, h2, i2, j2, k2 = 0; k2 < b3.length && !i2; ) {
              var l2 = b3[k2], m2 = b3[k2 + 1];
              for (c3 = d3 = 0; c3 < l2.length && !i2 && l2[c3]; ) if (i2 = l2[c3++].exec(a2)) for (f3 = 0; f3 < m2.length; f3++) j2 = i2[++d3], typeof (h2 = m2[f3]) === g && h2.length > 0 ? 2 === h2.length ? typeof h2[1] == e2 ? this[h2[0]] = h2[1].call(this, j2) : this[h2[0]] = h2[1] : 3 === h2.length ? typeof h2[1] !== e2 || h2[1].exec && h2[1].test ? this[h2[0]] = j2 ? j2.replace(h2[1], h2[2]) : void 0 : this[h2[0]] = j2 ? h2[1].call(this, j2, h2[2]) : void 0 : 4 === h2.length && (this[h2[0]] = j2 ? h2[3].call(this, j2.replace(h2[1], h2[2])) : void 0) : this[h2] = j2 || void 0;
              k2 += 2;
            }
          }, V = function(a2, b3) {
            for (var c3 in b3) if (typeof b3[c3] === g && b3[c3].length > 0) {
              for (var d3 = 0; d3 < b3[c3].length; d3++) if (R(b3[c3][d3], a2)) return "?" === c3 ? void 0 : c3;
            } else if (R(b3[c3], a2)) return "?" === c3 ? void 0 : c3;
            return a2;
          }, W = { ME: "4.90", "NT 3.11": "NT3.51", "NT 4.0": "NT4.0", 2e3: "NT 5.0", XP: ["NT 5.1", "NT 5.2"], Vista: "NT 6.0", 7: "NT 6.1", 8: "NT 6.2", 8.1: "NT 6.3", 10: ["NT 6.4", "NT 10.0"], RT: "ARM" }, X = { browser: [[/\b(?:crmo|crios)\/([\w\.]+)/i], [n, [k, "Chrome"]], [/edg(?:e|ios|a)?\/([\w\.]+)/i], [n, [k, "Edge"]], [/(opera mini)\/([-\w\.]+)/i, /(opera [mobiletab]{3,6})\b.+version\/([-\w\.]+)/i, /(opera)(?:.+version\/|[\/ ]+)([\w\.]+)/i], [k, n], [/opios[\/ ]+([\w\.]+)/i], [n, [k, G + " Mini"]], [/\bopr\/([\w\.]+)/i], [n, [k, G]], [/(kindle)\/([\w\.]+)/i, /(lunascape|maxthon|netfront|jasmine|blazer)[\/ ]?([\w\.]*)/i, /(avant |iemobile|slim)(?:browser)?[\/ ]?([\w\.]*)/i, /(ba?idubrowser)[\/ ]?([\w\.]+)/i, /(?:ms|\()(ie) ([\w\.]+)/i, /(flock|rockmelt|midori|epiphany|silk|skyfire|bolt|iron|vivaldi|iridium|phantomjs|bowser|quark|qupzilla|falkon|rekonq|puffin|brave|whale(?!.+naver)|qqbrowserlite|qq|duckduckgo)\/([-\w\.]+)/i, /(heytap|ovi)browser\/([\d\.]+)/i, /(weibo)__([\d\.]+)/i], [k, n], [/(?:\buc? ?browser|(?:juc.+)ucweb)[\/ ]?([\w\.]+)/i], [n, [k, "UC" + z]], [/microm.+\bqbcore\/([\w\.]+)/i, /\bqbcore\/([\w\.]+).+microm/i], [n, [k, "WeChat(Win) Desktop"]], [/micromessenger\/([\w\.]+)/i], [n, [k, "WeChat"]], [/konqueror\/([\w\.]+)/i], [n, [k, "Konqueror"]], [/trident.+rv[: ]([\w\.]{1,9})\b.+like gecko/i], [n, [k, "IE"]], [/ya(?:search)?browser\/([\w\.]+)/i], [n, [k, "Yandex"]], [/(avast|avg)\/([\w\.]+)/i], [[k, /(.+)/, "$1 Secure " + z], n], [/\bfocus\/([\w\.]+)/i], [n, [k, B + " Focus"]], [/\bopt\/([\w\.]+)/i], [n, [k, G + " Touch"]], [/coc_coc\w+\/([\w\.]+)/i], [n, [k, "Coc Coc"]], [/dolfin\/([\w\.]+)/i], [n, [k, "Dolphin"]], [/coast\/([\w\.]+)/i], [n, [k, G + " Coast"]], [/miuibrowser\/([\w\.]+)/i], [n, [k, "MIUI " + z]], [/fxios\/([-\w\.]+)/i], [n, [k, B]], [/\bqihu|(qi?ho?o?|360)browser/i], [[k, "360 " + z]], [/(oculus|samsung|sailfish|huawei)browser\/([\w\.]+)/i], [[k, /(.+)/, "$1 " + z], n], [/(comodo_dragon)\/([\w\.]+)/i], [[k, /_/g, " "], n], [/(electron)\/([\w\.]+) safari/i, /(tesla)(?: qtcarbrowser|\/(20\d\d\.[-\w\.]+))/i, /m?(qqbrowser|baiduboxapp|2345Explorer)[\/ ]?([\w\.]+)/i], [k, n], [/(metasr)[\/ ]?([\w\.]+)/i, /(lbbrowser)/i, /\[(linkedin)app\]/i], [k], [/((?:fban\/fbios|fb_iab\/fb4a)(?!.+fbav)|;fbav\/([\w\.]+);)/i], [[k, M], n], [/(kakao(?:talk|story))[\/ ]([\w\.]+)/i, /(naver)\(.*?(\d+\.[\w\.]+).*\)/i, /safari (line)\/([\w\.]+)/i, /\b(line)\/([\w\.]+)\/iab/i, /(chromium|instagram)[\/ ]([-\w\.]+)/i], [k, n], [/\bgsa\/([\w\.]+) .*safari\//i], [n, [k, "GSA"]], [/musical_ly(?:.+app_?version\/|_)([\w\.]+)/i], [n, [k, "TikTok"]], [/headlesschrome(?:\/([\w\.]+)| )/i], [n, [k, A + " Headless"]], [/ wv\).+(chrome)\/([\w\.]+)/i], [[k, A + " WebView"], n], [/droid.+ version\/([\w\.]+)\b.+(?:mobile safari|safari)/i], [n, [k, "Android " + z]], [/(chrome|omniweb|arora|[tizenoka]{5} ?browser)\/v?([\w\.]+)/i], [k, n], [/version\/([\w\.\,]+) .*mobile\/\w+ (safari)/i], [n, [k, "Mobile Safari"]], [/version\/([\w(\.|\,)]+) .*(mobile ?safari|safari)/i], [n, k], [/webkit.+?(mobile ?safari|safari)(\/[\w\.]+)/i], [k, [n, V, { "1.0": "/8", 1.2: "/1", 1.3: "/3", "2.0": "/412", "2.0.2": "/416", "2.0.3": "/417", "2.0.4": "/419", "?": "/" }]], [/(webkit|khtml)\/([\w\.]+)/i], [k, n], [/(navigator|netscape\d?)\/([-\w\.]+)/i], [[k, "Netscape"], n], [/mobile vr; rv:([\w\.]+)\).+firefox/i], [n, [k, B + " Reality"]], [/ekiohf.+(flow)\/([\w\.]+)/i, /(swiftfox)/i, /(icedragon|iceweasel|camino|chimera|fennec|maemo browser|minimo|conkeror|klar)[\/ ]?([\w\.\+]+)/i, /(seamonkey|k-meleon|icecat|iceape|firebird|phoenix|palemoon|basilisk|waterfox)\/([-\w\.]+)$/i, /(firefox)\/([\w\.]+)/i, /(mozilla)\/([\w\.]+) .+rv\:.+gecko\/\d+/i, /(polaris|lynx|dillo|icab|doris|amaya|w3m|netsurf|sleipnir|obigo|mosaic|(?:go|ice|up)[\. ]?browser)[-\/ ]?v?([\w\.]+)/i, /(links) \(([\w\.]+)/i, /panasonic;(viera)/i], [k, n], [/(cobalt)\/([\w\.]+)/i], [k, [n, /master.|lts./, ""]]], cpu: [[/(?:(amd|x(?:(?:86|64)[-_])?|wow|win)64)[;\)]/i], [[o, "amd64"]], [/(ia32(?=;))/i], [[o, S]], [/((?:i[346]|x)86)[;\)]/i], [[o, "ia32"]], [/\b(aarch64|arm(v?8e?l?|_?64))\b/i], [[o, "arm64"]], [/\b(arm(?:v[67])?ht?n?[fl]p?)\b/i], [[o, "armhf"]], [/windows (ce|mobile); ppc;/i], [[o, "arm"]], [/((?:ppc|powerpc)(?:64)?)(?: mac|;|\))/i], [[o, /ower/, "", S]], [/(sun4\w)[;\)]/i], [[o, "sparc"]], [/((?:avr32|ia64(?=;))|68k(?=\))|\barm(?=v(?:[1-7]|[5-7]1)l?|;|eabi)|(?=atmel )avr|(?:irix|mips|sparc)(?:64)?\b|pa-risc)/i], [[o, S]]], device: [[/\b(sch-i[89]0\d|shw-m380s|sm-[ptx]\w{2,4}|gt-[pn]\d{2,4}|sgh-t8[56]9|nexus 10)/i], [j, [m, H], [l, r]], [/\b((?:s[cgp]h|gt|sm)-\w+|sc[g-]?[\d]+a?|galaxy nexus)/i, /samsung[- ]([-\w]+)/i, /sec-(sgh\w+)/i], [j, [m, H], [l, q]], [/(?:\/|\()(ip(?:hone|od)[\w, ]*)(?:\/|;)/i], [j, [m, w], [l, q]], [/\((ipad);[-\w\),; ]+apple/i, /applecoremedia\/[\w\.]+ \((ipad)/i, /\b(ipad)\d\d?,\d\d?[;\]].+ios/i], [j, [m, w], [l, r]], [/(macintosh);/i], [j, [m, w]], [/\b(sh-?[altvz]?\d\d[a-ekm]?)/i], [j, [m, I], [l, q]], [/\b((?:ag[rs][23]?|bah2?|sht?|btv)-a?[lw]\d{2})\b(?!.+d\/s)/i], [j, [m, D], [l, r]], [/(?:huawei|honor)([-\w ]+)[;\)]/i, /\b(nexus 6p|\w{2,4}e?-[atu]?[ln][\dx][012359c][adn]?)\b(?!.+d\/s)/i], [j, [m, D], [l, q]], [/\b(poco[\w ]+)(?: bui|\))/i, /\b; (\w+) build\/hm\1/i, /\b(hm[-_ ]?note?[_ ]?(?:\d\w)?) bui/i, /\b(redmi[\-_ ]?(?:note|k)?[\w_ ]+)(?: bui|\))/i, /\b(mi[-_ ]?(?:a\d|one|one[_ ]plus|note lte|max|cc)?[_ ]?(?:\d?\w?)[_ ]?(?:plus|se|lite)?)(?: bui|\))/i], [[j, /_/g, " "], [m, K], [l, q]], [/\b(mi[-_ ]?(?:pad)(?:[\w_ ]+))(?: bui|\))/i], [[j, /_/g, " "], [m, K], [l, r]], [/; (\w+) bui.+ oppo/i, /\b(cph[12]\d{3}|p(?:af|c[al]|d\w|e[ar])[mt]\d0|x9007|a101op)\b/i], [j, [m, "OPPO"], [l, q]], [/vivo (\w+)(?: bui|\))/i, /\b(v[12]\d{3}\w?[at])(?: bui|;)/i], [j, [m, "Vivo"], [l, q]], [/\b(rmx[12]\d{3})(?: bui|;|\))/i], [j, [m, "Realme"], [l, q]], [/\b(milestone|droid(?:[2-4x]| (?:bionic|x2|pro|razr))?:?( 4g)?)\b[\w ]+build\//i, /\bmot(?:orola)?[- ](\w*)/i, /((?:moto[\w\(\) ]+|xt\d{3,4}|nexus 6)(?= bui|\)))/i], [j, [m, F], [l, q]], [/\b(mz60\d|xoom[2 ]{0,2}) build\//i], [j, [m, F], [l, r]], [/((?=lg)?[vl]k\-?\d{3}) bui| 3\.[-\w; ]{10}lg?-([06cv9]{3,4})/i], [j, [m, "LG"], [l, r]], [/(lm(?:-?f100[nv]?|-[\w\.]+)(?= bui|\))|nexus [45])/i, /\blg[-e;\/ ]+((?!browser|netcast|android tv)\w+)/i, /\blg-?([\d\w]+) bui/i], [j, [m, "LG"], [l, q]], [/(ideatab[-\w ]+)/i, /lenovo ?(s[56]000[-\w]+|tab(?:[\w ]+)|yt[-\d\w]{6}|tb[-\d\w]{6})/i], [j, [m, "Lenovo"], [l, r]], [/(?:maemo|nokia).*(n900|lumia \d+)/i, /nokia[-_ ]?([-\w\.]*)/i], [[j, /_/g, " "], [m, "Nokia"], [l, q]], [/(pixel c)\b/i], [j, [m, C], [l, r]], [/droid.+; (pixel[\daxl ]{0,6})(?: bui|\))/i], [j, [m, C], [l, q]], [/droid.+ (a?\d[0-2]{2}so|[c-g]\d{4}|so[-gl]\w+|xq-a\w[4-7][12])(?= bui|\).+chrome\/(?![1-6]{0,1}\d\.))/i], [j, [m, J], [l, q]], [/sony tablet [ps]/i, /\b(?:sony)?sgp\w+(?: bui|\))/i], [[j, "Xperia Tablet"], [m, J], [l, r]], [/ (kb2005|in20[12]5|be20[12][59])\b/i, /(?:one)?(?:plus)? (a\d0\d\d)(?: b|\))/i], [j, [m, "OnePlus"], [l, q]], [/(alexa)webm/i, /(kf[a-z]{2}wi|aeo[c-r]{2})( bui|\))/i, /(kf[a-z]+)( bui|\)).+silk\//i], [j, [m, v], [l, r]], [/((?:sd|kf)[0349hijorstuw]+)( bui|\)).+silk\//i], [[j, /(.+)/g, "Fire Phone $1"], [m, v], [l, q]], [/(playbook);[-\w\),; ]+(rim)/i], [j, m, [l, r]], [/\b((?:bb[a-f]|st[hv])100-\d)/i, /\(bb10; (\w+)/i], [j, [m, y], [l, q]], [/(?:\b|asus_)(transfo[prime ]{4,10} \w+|eeepc|slider \w+|nexus 7|padfone|p00[cj])/i], [j, [m, x], [l, r]], [/ (z[bes]6[027][012][km][ls]|zenfone \d\w?)\b/i], [j, [m, x], [l, q]], [/(nexus 9)/i], [j, [m, "HTC"], [l, r]], [/(htc)[-;_ ]{1,2}([\w ]+(?=\)| bui)|\w+)/i, /(zte)[- ]([\w ]+?)(?: bui|\/|\))/i, /(alcatel|geeksphone|nexian|panasonic(?!(?:;|\.))|sony(?!-bra))[-_ ]?([-\w]*)/i], [m, [j, /_/g, " "], [l, q]], [/droid.+; ([ab][1-7]-?[0178a]\d\d?)/i], [j, [m, "Acer"], [l, r]], [/droid.+; (m[1-5] note) bui/i, /\bmz-([-\w]{2,})/i], [j, [m, "Meizu"], [l, q]], [/(blackberry|benq|palm(?=\-)|sonyericsson|acer|asus|dell|meizu|motorola|polytron)[-_ ]?([-\w]*)/i, /(hp) ([\w ]+\w)/i, /(asus)-?(\w+)/i, /(microsoft); (lumia[\w ]+)/i, /(lenovo)[-_ ]?([-\w]+)/i, /(jolla)/i, /(oppo) ?([\w ]+) bui/i], [m, j, [l, q]], [/(kobo)\s(ereader|touch)/i, /(archos) (gamepad2?)/i, /(hp).+(touchpad(?!.+tablet)|tablet)/i, /(kindle)\/([\w\.]+)/i, /(nook)[\w ]+build\/(\w+)/i, /(dell) (strea[kpr\d ]*[\dko])/i, /(le[- ]+pan)[- ]+(\w{1,9}) bui/i, /(trinity)[- ]*(t\d{3}) bui/i, /(gigaset)[- ]+(q\w{1,9}) bui/i, /(vodafone) ([\w ]+)(?:\)| bui)/i], [m, j, [l, r]], [/(surface duo)/i], [j, [m, E], [l, r]], [/droid [\d\.]+; (fp\du?)(?: b|\))/i], [j, [m, "Fairphone"], [l, q]], [/(u304aa)/i], [j, [m, "AT&T"], [l, q]], [/\bsie-(\w*)/i], [j, [m, "Siemens"], [l, q]], [/\b(rct\w+) b/i], [j, [m, "RCA"], [l, r]], [/\b(venue[\d ]{2,7}) b/i], [j, [m, "Dell"], [l, r]], [/\b(q(?:mv|ta)\w+) b/i], [j, [m, "Verizon"], [l, r]], [/\b(?:barnes[& ]+noble |bn[rt])([\w\+ ]*) b/i], [j, [m, "Barnes & Noble"], [l, r]], [/\b(tm\d{3}\w+) b/i], [j, [m, "NuVision"], [l, r]], [/\b(k88) b/i], [j, [m, "ZTE"], [l, r]], [/\b(nx\d{3}j) b/i], [j, [m, "ZTE"], [l, q]], [/\b(gen\d{3}) b.+49h/i], [j, [m, "Swiss"], [l, q]], [/\b(zur\d{3}) b/i], [j, [m, "Swiss"], [l, r]], [/\b((zeki)?tb.*\b) b/i], [j, [m, "Zeki"], [l, r]], [/\b([yr]\d{2}) b/i, /\b(dragon[- ]+touch |dt)(\w{5}) b/i], [[m, "Dragon Touch"], j, [l, r]], [/\b(ns-?\w{0,9}) b/i], [j, [m, "Insignia"], [l, r]], [/\b((nxa|next)-?\w{0,9}) b/i], [j, [m, "NextBook"], [l, r]], [/\b(xtreme\_)?(v(1[045]|2[015]|[3469]0|7[05])) b/i], [[m, "Voice"], j, [l, q]], [/\b(lvtel\-)?(v1[12]) b/i], [[m, "LvTel"], j, [l, q]], [/\b(ph-1) /i], [j, [m, "Essential"], [l, q]], [/\b(v(100md|700na|7011|917g).*\b) b/i], [j, [m, "Envizen"], [l, r]], [/\b(trio[-\w\. ]+) b/i], [j, [m, "MachSpeed"], [l, r]], [/\btu_(1491) b/i], [j, [m, "Rotor"], [l, r]], [/(shield[\w ]+) b/i], [j, [m, "Nvidia"], [l, r]], [/(sprint) (\w+)/i], [m, j, [l, q]], [/(kin\.[onetw]{3})/i], [[j, /\./g, " "], [m, E], [l, q]], [/droid.+; (cc6666?|et5[16]|mc[239][23]x?|vc8[03]x?)\)/i], [j, [m, L], [l, r]], [/droid.+; (ec30|ps20|tc[2-8]\d[kx])\)/i], [j, [m, L], [l, q]], [/smart-tv.+(samsung)/i], [m, [l, s]], [/hbbtv.+maple;(\d+)/i], [[j, /^/, "SmartTV"], [m, H], [l, s]], [/(nux; netcast.+smarttv|lg (netcast\.tv-201\d|android tv))/i], [[m, "LG"], [l, s]], [/(apple) ?tv/i], [m, [j, w + " TV"], [l, s]], [/crkey/i], [[j, A + "cast"], [m, C], [l, s]], [/droid.+aft(\w)( bui|\))/i], [j, [m, v], [l, s]], [/\(dtv[\);].+(aquos)/i, /(aquos-tv[\w ]+)\)/i], [j, [m, I], [l, s]], [/(bravia[\w ]+)( bui|\))/i], [j, [m, J], [l, s]], [/(mitv-\w{5}) bui/i], [j, [m, K], [l, s]], [/Hbbtv.*(technisat) (.*);/i], [m, j, [l, s]], [/\b(roku)[\dx]*[\)\/]((?:dvp-)?[\d\.]*)/i, /hbbtv\/\d+\.\d+\.\d+ +\([\w\+ ]*; *([\w\d][^;]*);([^;]*)/i], [[m, T], [j, T], [l, s]], [/\b(android tv|smart[- ]?tv|opera tv|tv; rv:)\b/i], [[l, s]], [/(ouya)/i, /(nintendo) ([wids3utch]+)/i], [m, j, [l, p]], [/droid.+; (shield) bui/i], [j, [m, "Nvidia"], [l, p]], [/(playstation [345portablevi]+)/i], [j, [m, J], [l, p]], [/\b(xbox(?: one)?(?!; xbox))[\); ]/i], [j, [m, E], [l, p]], [/((pebble))app/i], [m, j, [l, t]], [/(watch)(?: ?os[,\/]|\d,\d\/)[\d\.]+/i], [j, [m, w], [l, t]], [/droid.+; (glass) \d/i], [j, [m, C], [l, t]], [/droid.+; (wt63?0{2,3})\)/i], [j, [m, L], [l, t]], [/(quest( 2| pro)?)/i], [j, [m, M], [l, t]], [/(tesla)(?: qtcarbrowser|\/[-\w\.]+)/i], [m, [l, u]], [/(aeobc)\b/i], [j, [m, v], [l, u]], [/droid .+?; ([^;]+?)(?: bui|\) applew).+? mobile safari/i], [j, [l, q]], [/droid .+?; ([^;]+?)(?: bui|\) applew).+?(?! mobile) safari/i], [j, [l, r]], [/\b((tablet|tab)[;\/]|focus\/\d(?!.+mobile))/i], [[l, r]], [/(phone|mobile(?:[;\/]| [ \w\/\.]*safari)|pda(?=.+windows ce))/i], [[l, q]], [/(android[-\w\. ]{0,9});.+buil/i], [j, [m, "Generic"]]], engine: [[/windows.+ edge\/([\w\.]+)/i], [n, [k, "EdgeHTML"]], [/webkit\/537\.36.+chrome\/(?!27)([\w\.]+)/i], [n, [k, "Blink"]], [/(presto)\/([\w\.]+)/i, /(webkit|trident|netfront|netsurf|amaya|lynx|w3m|goanna)\/([\w\.]+)/i, /ekioh(flow)\/([\w\.]+)/i, /(khtml|tasman|links)[\/ ]\(?([\w\.]+)/i, /(icab)[\/ ]([23]\.[\d\.]+)/i, /\b(libweb)/i], [k, n], [/rv\:([\w\.]{1,9})\b.+(gecko)/i], [n, k]], os: [[/microsoft (windows) (vista|xp)/i], [k, n], [/(windows) nt 6\.2; (arm)/i, /(windows (?:phone(?: os)?|mobile))[\/ ]?([\d\.\w ]*)/i, /(windows)[\/ ]?([ntce\d\. ]+\w)(?!.+xbox)/i], [k, [n, V, W]], [/(win(?=3|9|n)|win 9x )([nt\d\.]+)/i], [[k, "Windows"], [n, V, W]], [/ip[honead]{2,4}\b(?:.*os ([\w]+) like mac|; opera)/i, /ios;fbsv\/([\d\.]+)/i, /cfnetwork\/.+darwin/i], [[n, /_/g, "."], [k, "iOS"]], [/(mac os x) ?([\w\. ]*)/i, /(macintosh|mac_powerpc\b)(?!.+haiku)/i], [[k, O], [n, /_/g, "."]], [/droid ([\w\.]+)\b.+(android[- ]x86|harmonyos)/i], [n, k], [/(android|webos|qnx|bada|rim tablet os|maemo|meego|sailfish)[-\/ ]?([\w\.]*)/i, /(blackberry)\w*\/([\w\.]*)/i, /(tizen|kaios)[\/ ]([\w\.]+)/i, /\((series40);/i], [k, n], [/\(bb(10);/i], [n, [k, y]], [/(?:symbian ?os|symbos|s60(?=;)|series60)[-\/ ]?([\w\.]*)/i], [n, [k, "Symbian"]], [/mozilla\/[\d\.]+ \((?:mobile|tablet|tv|mobile; [\w ]+); rv:.+ gecko\/([\w\.]+)/i], [n, [k, B + " OS"]], [/web0s;.+rt(tv)/i, /\b(?:hp)?wos(?:browser)?\/([\w\.]+)/i], [n, [k, "webOS"]], [/watch(?: ?os[,\/]|\d,\d\/)([\d\.]+)/i], [n, [k, "watchOS"]], [/crkey\/([\d\.]+)/i], [n, [k, A + "cast"]], [/(cros) [\w]+(?:\)| ([\w\.]+)\b)/i], [[k, N], n], [/panasonic;(viera)/i, /(netrange)mmh/i, /(nettv)\/(\d+\.[\w\.]+)/i, /(nintendo|playstation) ([wids345portablevuch]+)/i, /(xbox); +xbox ([^\);]+)/i, /\b(joli|palm)\b ?(?:os)?\/?([\w\.]*)/i, /(mint)[\/\(\) ]?(\w*)/i, /(mageia|vectorlinux)[; ]/i, /([kxln]?ubuntu|debian|suse|opensuse|gentoo|arch(?= linux)|slackware|fedora|mandriva|centos|pclinuxos|red ?hat|zenwalk|linpus|raspbian|plan 9|minix|risc os|contiki|deepin|manjaro|elementary os|sabayon|linspire)(?: gnu\/linux)?(?: enterprise)?(?:[- ]linux)?(?:-gnu)?[-\/ ]?(?!chrom|package)([-\w\.]*)/i, /(hurd|linux) ?([\w\.]*)/i, /(gnu) ?([\w\.]*)/i, /\b([-frentopcghs]{0,5}bsd|dragonfly)[\/ ]?(?!amd|[ix346]{1,2}86)([\w\.]*)/i, /(haiku) (\w+)/i], [k, n], [/(sunos) ?([\w\.\d]*)/i], [[k, "Solaris"], n], [/((?:open)?solaris)[-\/ ]?([\w\.]*)/i, /(aix) ((\d)(?=\.|\)| )[\w\.])*/i, /\b(beos|os\/2|amigaos|morphos|openvms|fuchsia|hp-ux|serenityos)/i, /(unix) ?([\w\.]*)/i], [k, n]] }, Y = function(a2, b3) {
            if (typeof a2 === g && (b3 = a2, a2 = void 0), !(this instanceof Y)) return new Y(a2, b3).getResult();
            var c3 = typeof d2 !== f2 && d2.navigator ? d2.navigator : void 0, p2 = a2 || (c3 && c3.userAgent ? c3.userAgent : ""), s2 = c3 && c3.userAgentData ? c3.userAgentData : void 0, t2 = b3 ? P(X, b3) : X, u2 = c3 && c3.userAgent == p2;
            return this.getBrowser = function() {
              var a3, b4 = {};
              return b4[k] = void 0, b4[n] = void 0, U.call(b4, p2, t2.browser), b4[i] = typeof (a3 = b4[n]) === h ? a3.replace(/[^\d\.]/g, "").split(".")[0] : void 0, u2 && c3 && c3.brave && typeof c3.brave.isBrave == e2 && (b4[k] = "Brave"), b4;
            }, this.getCPU = function() {
              var a3 = {};
              return a3[o] = void 0, U.call(a3, p2, t2.cpu), a3;
            }, this.getDevice = function() {
              var a3 = {};
              return a3[m] = void 0, a3[j] = void 0, a3[l] = void 0, U.call(a3, p2, t2.device), u2 && !a3[l] && s2 && s2.mobile && (a3[l] = q), u2 && "Macintosh" == a3[j] && c3 && typeof c3.standalone !== f2 && c3.maxTouchPoints && c3.maxTouchPoints > 2 && (a3[j] = "iPad", a3[l] = r), a3;
            }, this.getEngine = function() {
              var a3 = {};
              return a3[k] = void 0, a3[n] = void 0, U.call(a3, p2, t2.engine), a3;
            }, this.getOS = function() {
              var a3 = {};
              return a3[k] = void 0, a3[n] = void 0, U.call(a3, p2, t2.os), u2 && !a3[k] && s2 && "Unknown" != s2.platform && (a3[k] = s2.platform.replace(/chrome os/i, N).replace(/macos/i, O)), a3;
            }, this.getResult = function() {
              return { ua: this.getUA(), browser: this.getBrowser(), engine: this.getEngine(), os: this.getOS(), device: this.getDevice(), cpu: this.getCPU() };
            }, this.getUA = function() {
              return p2;
            }, this.setUA = function(a3) {
              return p2 = typeof a3 === h && a3.length > 350 ? T(a3, 350) : a3, this;
            }, this.setUA(p2), this;
          };
          if (Y.VERSION = "1.0.35", Y.BROWSER = Q([k, n, i]), Y.CPU = Q([o]), Y.DEVICE = Q([j, m, l, p, q, s, r, t, u]), Y.ENGINE = Y.OS = Q([k, n]), typeof c2 !== f2) b2.exports && (c2 = b2.exports = Y), c2.UAParser = Y;
          else if (typeof define === e2 && define.amd) a.r, void 0 !== Y && a.v(Y);
          else typeof d2 !== f2 && (d2.UAParser = Y);
          var Z = typeof d2 !== f2 && (d2.jQuery || d2.Zepto);
          if (Z && !Z.ua) {
            var $ = new Y();
            Z.ua = $.getResult(), Z.ua.get = function() {
              return $.getUA();
            }, Z.ua.set = function(a2) {
              $.setUA(a2);
              var b3 = $.getResult();
              for (var c3 in b3) Z.ua[c3] = b3[c3];
            };
          }
        })(this);
      } }, e = {};
      function f(a2) {
        var b2 = e[a2];
        if (void 0 !== b2) return b2.exports;
        var c2 = e[a2] = { exports: {} }, g = true;
        try {
          d[a2].call(c2.exports, c2, c2.exports, f), g = false;
        } finally {
          g && delete e[a2];
        }
        return c2.exports;
      }
      f.ab = "/ROOT/node_modules/next/dist/compiled/ua-parser-js/", b.exports = f(943);
    }, 74398, (a, b, c) => {
    }, 68886, (a, b, c) => {
      b.exports = a.r(54846);
    }]);
  }
});

// .next/server/edge/chunks/turbopack-node_modules_next_dist_esm_build_templates_edge-wrapper_0ini9h3smby7-.js
var require_turbopack_node_modules_next_dist_esm_build_templates_edge_wrapper_0ini9h3smby7 = __commonJS({
  ".next/server/edge/chunks/turbopack-node_modules_next_dist_esm_build_templates_edge-wrapper_0ini9h3smby7-.js"() {
    "use strict";
    (globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push(["chunks/turbopack-node_modules_next_dist_esm_build_templates_edge-wrapper_0ini9h3smby7-.js", { otherChunks: ["chunks/node_modules_next_dist_esm_build_templates_edge-wrapper_0_kjzx3beo6lz.js", "chunks/[root-of-the-server]__1fxobst3qjepb._.js"], runtimeModuleIds: [35825] }]), (() => {
      let e;
      var t, r = globalThis.TURBOPACK;
      if (void 0 === r) r = [];
      else if (!Array.isArray(r)) return;
      var n = ((t = n || {})[t.Runtime = 0] = "Runtime", t[t.Parent = 1] = "Parent", t[t.Update = 2] = "Update", t);
      let o = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new WeakMap();
      function i(e2, t2) {
        this.m = e2, this.e = t2;
      }
      let u = i.prototype;
      u.M = o;
      let a = Object.prototype.hasOwnProperty, s = "u" > typeof Symbol && Symbol.toStringTag;
      function f(e2, t2, r2) {
        a.call(e2, t2) || Object.defineProperty(e2, t2, r2);
      }
      function c(e2, t2) {
        let r2 = e2.get(t2);
        if (r2?.error) throw r2.error;
        return r2;
      }
      function d(e2, t2) {
        let r2 = e2.get(t2);
        return void 0 === r2 && (r2 = p(t2), e2.set(t2, r2)), r2;
      }
      function p(e2) {
        return { exports: {}, error: void 0, id: e2, namespaceObject: void 0 };
      }
      function h(e2, t2, r2) {
        f(e2, "__esModule", { value: true }), s && f(e2, s, { value: "Module" });
        let n2 = 0;
        for (; n2 < t2.length; ) {
          let r3 = t2[n2++], o2 = t2[n2++];
          if ("number" == typeof o2) if (0 === o2) f(e2, r3, { value: t2[n2++], enumerable: true, writable: false });
          else throw Error(`unexpected tag: ${o2}`);
          else "function" == typeof t2[n2] ? f(e2, r3, { get: o2, set: t2[n2++], enumerable: true }) : f(e2, r3, { get: o2, enumerable: true });
        }
        r2 || Object.seal(e2);
      }
      function m(e2, t2, r2) {
        let n2, o2;
        null != t2 ? o2 = (n2 = d(this.c, t2)).exports : (n2 = this.m, o2 = this.e), n2.namespaceObject = o2, h(o2, e2, r2);
      }
      function g(e2, t2, r2, n2) {
        let o2 = Reflect.getOwnPropertyDescriptor(r2, n2);
        if (o2) {
          if ("value" in o2) return void e2.push(t2, 0, o2.value);
          if (o2.get) return void e2.push(t2, o2.get);
        }
        e2.push(t2, () => r2[n2]);
      }
      function y(e2, t2) {
        (null != t2 ? d(this.c, t2) : this.m).exports = e2;
      }
      u.s = m, u.S = function(e2, t2) {
        let r2 = [], n2 = 0;
        for (; n2 < e2.length; ) {
          let t3 = e2[n2++], o2 = n2;
          for (; n2 < e2.length && 0 !== e2[n2]; ) n2++;
          let l2 = n2;
          n2++;
          let i2 = "string" == typeof t3 || "number" == typeof t3 ? k.call(this, t3) : t3;
          if (l2 - o2 == 1) {
            let t4 = e2[o2].split(",");
            for (let e3 = 0; e3 < t4.length; e3 += 2) g(r2, t4[e3], i2, t4[e3 + 1]);
          } else for (let t4 = o2; t4 < l2; t4 += 2) g(r2, e2[t4], i2, e2[t4 + 1]);
        }
        m.call(this, r2, t2);
      }, u.j = function(e2, t2) {
        let r2, n2;
        null != t2 ? n2 = (r2 = d(this.c, t2)).exports : (r2 = this.m, n2 = this.e);
        let o2 = (function(e3, t3) {
          let r3 = l.get(e3);
          if (!r3) {
            l.set(e3, r3 = []);
            let n3 = (e4) => {
              if ("default" !== e4) {
                for (let t4 of r3) if (a.call(t4, e4)) return t4;
              }
            };
            e3.exports = e3.namespaceObject = new Proxy(t3, { get(e4, t4) {
              if (a.call(e4, t4) || "default" === t4 || "__esModule" === t4) return Reflect.get(e4, t4);
              let r4 = n3(t4);
              return r4 && Reflect.get(r4, t4);
            }, set: () => false, defineProperty: () => false, deleteProperty: () => false, has: (e4, t4) => !!Reflect.has(e4, t4) || "default" !== t4 && "__esModule" !== t4 && void 0 !== n3(t4), ownKeys(e4) {
              let t4 = Reflect.ownKeys(e4);
              for (let e5 of r3) for (let r4 of Reflect.ownKeys(e5)) "default" === r4 || t4.includes(r4) || t4.push(r4);
              return t4;
            }, getOwnPropertyDescriptor(e4, t4) {
              let r4 = Reflect.getOwnPropertyDescriptor(e4, t4);
              if (r4 || "default" === t4 || "__esModule" === t4) return r4;
              let o3 = n3(t4);
              if (o3) return { enumerable: true, configurable: true, get: () => Reflect.get(o3, t4) };
            } });
          }
          return r3;
        })(r2, n2);
        "object" == typeof e2 && null !== e2 && o2.push(e2);
      }, u.v = y, u.n = function(e2, t2) {
        let r2;
        (r2 = null != t2 ? d(this.c, t2) : this.m).exports = r2.namespaceObject = e2;
      };
      let b = Object.getPrototypeOf ? (e2) => Object.getPrototypeOf(e2) : (e2) => e2.__proto__, _ = [null, b({}), b([]), b(b)];
      function w(e2, t2, r2) {
        let n2 = [], o2 = -1;
        for (let t3 = e2; ("object" == typeof t3 || "function" == typeof t3) && !_.includes(t3); t3 = b(t3)) for (let r3 of Object.getOwnPropertyNames(t3)) n2.push(r3, /* @__PURE__ */ (function(e3, t4) {
          return () => e3[t4];
        })(e2, r3)), -1 === o2 && "default" === r3 && (o2 = n2.length - 1);
        return r2 && o2 >= 0 || (o2 >= 0 ? n2.splice(o2, 1, 0, e2) : n2.push("default", 0, e2)), h(t2, n2), t2;
      }
      function O(e2) {
        return "function" == typeof e2 ? function(...t2) {
          return e2.apply(this, t2);
        } : /* @__PURE__ */ Object.create(null);
      }
      function k(e2) {
        let t2 = I(e2, this.m);
        if (t2.namespaceObject) return t2.namespaceObject;
        let r2 = t2.exports;
        return t2.namespaceObject = w(r2, O(r2), r2 && r2.__esModule);
      }
      function v(e2) {
        return (0, I(e2, this.m).exports)(k.bind(this));
      }
      function P(e2) {
        let t2 = e2.indexOf("#");
        -1 !== t2 && (e2 = e2.substring(0, t2));
        let r2 = e2.indexOf("?");
        return -1 !== r2 && (e2 = e2.substring(0, r2)), e2;
      }
      function R(e2) {
        return "string" == typeof e2 ? e2 : e2.path;
      }
      u.i = k, u.A = v, u.t = "function" == typeof __require ? __require : function() {
        throw Error("Unexpected use of runtime require");
      }, u.r = function(e2) {
        return I(e2, this.m).exports;
      }, u.f = function(e2, t2 = 0) {
        let r2 = this, n2 = this.m, o2 = {};
        for (let l3 = 0; l3 < e2.length; l3 += 2) {
          let i2, u2, a2 = e2[l3 + 1];
          "function" == typeof a2 ? i2 = u2 = a2 : (i2 = () => a2, u2 = 0 === t2 ? () => void 0 === a2 ? {} : I(a2, n2).exports : void 0 === a2 ? () => Promise.resolve({}) : 1 === t2 ? () => Promise.resolve().then(() => k.call(r2, a2)) : () => v.call(r2, a2)), o2[e2[l3]] = { id: i2, module: u2 };
        }
        function l2(e3) {
          if (e3 = P(e3), a.call(o2, e3)) return o2[e3].module();
          let t3 = Error(`Cannot find module '${e3}'`);
          throw t3.code = "MODULE_NOT_FOUND", t3;
        }
        return l2.keys = () => Object.keys(o2), l2.resolve = (e3) => {
          if (e3 = P(e3), a.call(o2, e3)) return o2[e3].id();
          let t3 = Error(`Cannot find module '${e3}'`);
          throw t3.code = "MODULE_NOT_FOUND", t3;
        }, l2.import = async (e3) => await l2(e3), l2;
      };
      let C = function(e2) {
        let t2 = new URL(e2, "x:/"), r2 = {};
        for (let e3 in t2) r2[e3] = t2[e3];
        for (let t3 in r2.href = e2, r2.pathname = e2.replace(/[?#].*/, ""), r2.origin = r2.protocol = "", r2.toString = r2.toJSON = (...t4) => e2, r2) Object.defineProperty(this, t3, { enumerable: true, configurable: true, value: r2[t3] });
      };
      function j(e2, t2) {
        throw Error(`Invariant: ${t2(e2)}`);
      }
      C.prototype = URL.prototype, u.U = C, u.z = function(e2) {
        throw Error("dynamic usage of require is not supported");
      }, u.g = globalThis;
      let U = i.prototype, x = "string" == typeof TURBOPACK_CHUNK_BASE_PATH ? TURBOPACK_CHUNK_BASE_PATH : "", M = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map(), E = /* @__PURE__ */ new Map();
      function T(e2, t2, r2) {
        e2.set(t2, r2), r2.catch(() => {
          e2.get(t2) === r2 && e2.delete(t2);
        });
      }
      U.l = function(e2) {
        return (async function(e3, t2, r2) {
          let n2;
          if ("string" == typeof r2) return (function(e4, t3, r3) {
            return S(e4, t3, q(r3));
          })(e3, t2, r2);
          let l2 = r2.included || [], i2 = l2.map((e4) => !!o.has(e4) || M.get(e4));
          if (i2.length > 0 && i2.every((e4) => e4)) return void await Promise.all(i2);
          for (let o2 of (n2 = S(e3, t2, q(r2.path)), l2)) M.has(o2) || T(M, o2, n2);
          await n2;
        })(n.Parent, this.m.id, e2);
      };
      let A = Promise.resolve(void 0), K = /* @__PURE__ */ new WeakMap();
      function S(t2, r2, o2) {
        let l2 = e.loadChunkCached(t2, o2), i2 = K.get(l2);
        if (void 0 === i2) {
          let e2 = K.set.bind(K, l2, A);
          i2 = l2.then(e2).catch((e3) => {
            let l3;
            switch (t2) {
              case n.Runtime:
                l3 = `as a runtime dependency of chunk ${r2}`;
                break;
              case n.Parent:
                l3 = `from module ${r2}`;
                break;
              case n.Update:
                l3 = "from an HMR update";
                break;
              default:
                j(t2, (e4) => `Unknown source type: ${e4}`);
            }
            let i3 = Error(`Failed to load chunk ${o2} ${l3}${e3 ? `: ${e3}` : ""}`, e3 ? { cause: e3 } : void 0);
            throw i3.name = "ChunkLoadError", i3;
          }), K.set(l2, i2);
        }
        return i2;
      }
      U.L = function(e2) {
        var t2, r2;
        return t2 = n.Parent, r2 = this.m.id, S(t2, r2, e2);
      };
      U.R = function(e2) {
        let t2 = I(e2, this.m).exports;
        return t2?.default ?? t2;
      }, U.P = function(e2) {
        return `/ROOT/${e2 ?? ""}`;
      }, U.F = function(e2, t2) {
        return `file:///${encodeURIComponent(t2 ?? "ROOT")}/${e2.split("/").map(encodeURIComponent).join("/")}`;
      }, U.q = function(e2, t2) {
        y.call(this, `${e2}`, t2);
      };
      let N = /[^A-Za-z0-9\-_.!~*'()/]/;
      function q(e2, t2 = x) {
        let r2 = N.test(e2) ? e2.split("/").map(encodeURIComponent).join("/") : e2;
        return `${t2}${r2}`;
      }
      U.b = x, U.X = "", U.h = q;
      let B = /* @__PURE__ */ new Map();
      u.c = B;
      let I = (e2, t2) => c(B, e2) ?? H(e2, n.Parent, t2.id);
      function H(e2, t2, r2) {
        let n2 = o.get(e2);
        if ("function" != typeof n2) throw Error((function(e3, t3, r3) {
          let n3;
          switch (t3) {
            case 0:
              n3 = `as a runtime entry of chunk ${r3}`;
              break;
            case 1:
              n3 = `because it was required from module ${r3}`;
              break;
            case 2:
              n3 = "because of an HMR update";
              break;
            default:
              j(t3, (e4) => `Unknown source type: ${e4}`);
          }
          return `Module ${e3} was instantiated ${n3}, but the module factory is not available.`;
        })(e2, t2, r2));
        let l2 = p(e2), u2 = l2.exports;
        B.set(e2, l2);
        let a2 = new i(l2, u2);
        try {
          n2(a2, l2, u2);
        } catch (e3) {
          throw l2.error = e3, e3;
        }
        return l2.namespaceObject && l2.exports !== l2.namespaceObject && w(l2.exports, l2.namespaceObject), l2;
      }
      function L(t2) {
        let r2;
        if (!Array.isArray(t2)) return e.registerChunk(void 0, t2);
        let n2 = (function(e2) {
          if ("string" == typeof e2) return e2;
          if (e2) return { src: e2.getAttribute("src") };
          if ("u" > typeof TURBOPACK_NEXT_CHUNK_URLS) return { src: TURBOPACK_NEXT_CHUNK_URLS.pop() };
          throw Error("chunk path empty but not in a worker");
        })(t2[0]);
        return 2 === t2.length ? r2 = t2[1] : (r2 = void 0, !(function e2(t3, r3, n3) {
          let l2 = r3, i2 = t3[l2];
          for (Array.isArray(i2) && (e2(i2, 0, n3), l2++); l2 < t3.length; ) {
            let e3, r4 = l2 + 1;
            for (; r4 < t3.length && "function" != typeof t3[r4]; ) r4++;
            if (r4 === t3.length) throw Error("malformed chunk format, expected a factory function");
            let i3 = t3[r4];
            for (let n4 = l2; n4 < r4; n4++) {
              let r5 = t3[n4], l3 = o.get(r5);
              if (l3) {
                e3 = l3;
                break;
              }
            }
            let u2 = e3 ?? i3, a2 = false;
            for (let e4 = l2; e4 < r4; e4++) {
              let r5 = t3[e4];
              o.has(r5) || (a2 || (u2 === i3 && Object.defineProperty(i3, "name", { value: "module evaluation" }), a2 = true), o.set(r5, u2), n3?.(r5));
            }
            l2 = r4 + 1;
          }
        })(t2, 1)), e.registerChunk(n2, r2);
      }
      function D(e2, t2, r2 = false) {
        let n2;
        try {
          n2 = t2();
        } catch (t3) {
          throw Error(`Failed to load external module ${e2}: ${t3}`);
        }
        return !r2 || n2.__esModule ? n2 : w(n2, O(n2), true);
      }
      u.y = async function(e2) {
        let t2;
        try {
          t2 = await import(e2);
        } catch (t3) {
          throw Error(`Failed to load external module ${e2}: ${t3}`);
        }
        return t2 && t2.__esModule && t2.default && "default" in t2.default ? w(t2.default, O(t2), true) : t2;
      }, D.resolve = (e2, t2) => __require.resolve(e2, t2), u.x = D, e = { registerChunk(e2, t2) {
        if (null == e2) throw Error("inline entry registration is not supported");
        let r2 = (function(e3) {
          if ("string" == typeof e3) return e3;
          let t3 = decodeURIComponent(e3.src.replace(/[?#].*$/, ""));
          return t3.startsWith(x) ? t3.slice(x.length) : t3;
        })(e2);
        z.add(r2), (function(e3) {
          let t3 = F.get(e3);
          if (null != t3) {
            for (let r3 of t3) r3.requiredChunks.delete(e3), 0 === r3.requiredChunks.size && W(r3.runtimeModuleIds, r3.chunkPath);
            F.delete(e3);
          }
        })(r2), null != t2 && (0 === t2.otherChunks.length ? W(t2.runtimeModuleIds, r2) : (function(e3, t3, r3) {
          let n2 = /* @__PURE__ */ new Set(), o2 = { runtimeModuleIds: r3, chunkPath: e3, requiredChunks: n2 };
          for (let e4 of t3) {
            let t4 = R(e4);
            if (z.has(t4)) continue;
            n2.add(t4);
            let r4 = F.get(t4);
            null == r4 && (r4 = /* @__PURE__ */ new Set(), F.set(t4, r4)), r4.add(o2);
          }
          0 === o2.requiredChunks.size && W(o2.runtimeModuleIds, o2.chunkPath);
        })(r2, t2.otherChunks.filter((e3) => (function(e4) {
          let t3, r3 = e4.indexOf("?");
          if (-1 !== r3) t3 = r3;
          else {
            let r4 = e4.indexOf("#");
            t3 = -1 !== r4 ? r4 : e4.length;
          }
          return t3 >= 3 && e4.startsWith(".js", t3 - 3);
        })(R(e3))), t2.runtimeModuleIds));
      }, loadChunkCached(e2, t2) {
        throw Error("chunk loading is not supported");
      } };
      let z = /* @__PURE__ */ new Set(), F = /* @__PURE__ */ new Map();
      function W(e2, t2) {
        for (let r2 of e2) c(B, r2) ?? H(r2, n.Runtime, t2);
      }
      globalThis.TURBOPACK = { push: L }, r.forEach(L);
    })();
  }
});

// node_modules/@opennextjs/aws/dist/core/edgeFunctionHandler.js
var edgeFunctionHandler_exports = {};
__export(edgeFunctionHandler_exports, {
  default: () => edgeFunctionHandler
});
async function edgeFunctionHandler(request) {
  const path3 = new URL(request.url).pathname;
  const routes = globalThis._ROUTES;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(path3);
  } catch {
  }
  const correspondingRoute = routes.find((route) => route.regex.some((r) => {
    const regex = new RegExp(r);
    return regex.test(path3) || decodedPath !== void 0 && regex.test(decodedPath);
  }));
  if (!correspondingRoute) {
    throw new Error(`No route found for ${request.url}`);
  }
  const entry = await self._ENTRIES[`middleware_${correspondingRoute.name}`];
  const result = await entry.default({
    page: correspondingRoute.page,
    request: {
      ...request,
      page: {
        name: correspondingRoute.name
      }
    }
  });
  globalThis.__openNextAls.getStore()?.pendingPromiseRunner.add(result.waitUntil);
  const response = result.response;
  return response;
}
var init_edgeFunctionHandler = __esm({
  "node_modules/@opennextjs/aws/dist/core/edgeFunctionHandler.js"() {
    globalThis._ENTRIES = {};
    globalThis.self = globalThis;
    globalThis._ROUTES = [{ "name": "middleware", "page": "/", "regex": ["^(?:\\/(_next\\/data\\/[^/]{1,}))?(?:\\/((?!_next\\/static|_next\\/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*))(\\.json|\\.rsc|\\.segments\\/.+\\.segment\\.rsc)?[\\/#\\?]?$"] }];
    require_node_modules_next_dist_esm_build_templates_edge_wrapper_0_kjzx3beo6lz();
    require_root_of_the_server_1fxobst3qjepb();
    require_turbopack_node_modules_next_dist_esm_build_templates_edge_wrapper_0ini9h3smby7();
  }
});

// node_modules/@opennextjs/aws/dist/utils/promise.js
init_logger();

// node_modules/@opennextjs/aws/dist/utils/requestCache.js
var RequestCache = class {
  _caches = /* @__PURE__ */ new Map();
  /**
   * Returns the Map registered under `key`.
   * If no Map exists yet for that key, a new empty Map is created, stored, and returned.
   * Repeated calls with the same key always return the **same** Map instance.
   */
  getOrCreate(key) {
    let cache = this._caches.get(key);
    if (!cache) {
      cache = /* @__PURE__ */ new Map();
      this._caches.set(key, cache);
    }
    return cache;
  }
};

// node_modules/@opennextjs/aws/dist/utils/promise.js
var DetachedPromise = class {
  resolve;
  reject;
  promise;
  constructor() {
    let resolve;
    let reject;
    this.promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    this.resolve = resolve;
    this.reject = reject;
  }
};
var DetachedPromiseRunner = class {
  promises = [];
  /**
   * Create a deferred promise tracked by this runner.
   *
   * @returns The tracked promise and its resolve/reject functions.
   */
  withResolvers() {
    const detachedPromise = new DetachedPromise();
    this.add(detachedPromise.promise);
    return detachedPromise;
  }
  /**
   * Track background work and handle failures immediately.
   *
   * @param promise Work to await, including work registered during an active drain.
   * @returns Nothing; failures are logged rather than propagated.
   */
  add(promise) {
    this.promises.push(promise.then(() => {
    }, error));
  }
  /**
   * Drain tracked work, including additions made while earlier work is pending.
   *
   * Work started after the drain has settled still needs a new runtime waitUntil.
   * @returns Resolves when all work registered during this drain has settled.
   */
  async await() {
    debug(`Awaiting ${this.promises.length} detached promises`);
    let awaited = 0;
    while (awaited < this.promises.length) {
      const batch = this.promises.slice(awaited);
      awaited = this.promises.length;
      await Promise.all(batch);
    }
  }
};
async function awaitAllDetachedPromise() {
  const store = globalThis.__openNextAls.getStore();
  const promisesToAwait = store?.pendingPromiseRunner.await() ?? Promise.resolve();
  if (store?.waitUntil) {
    store.waitUntil(promisesToAwait);
    return;
  }
  await promisesToAwait;
}
function provideNextAfterProvider() {
  const NEXT_REQUEST_CONTEXT_SYMBOL = /* @__PURE__ */ Symbol.for("@next/request-context");
  const VERCEL_REQUEST_CONTEXT_SYMBOL = /* @__PURE__ */ Symbol.for("@vercel/request-context");
  const nextAfterContext = {
    get: () => {
      const store = globalThis.__openNextAls.getStore();
      return {
        waitUntil: store?.waitUntil ?? ((promise) => store?.pendingPromiseRunner.add(promise))
      };
    }
  };
  globalThis[NEXT_REQUEST_CONTEXT_SYMBOL] = nextAfterContext;
  if (process.env.EMULATE_VERCEL_REQUEST_CONTEXT) {
    globalThis[VERCEL_REQUEST_CONTEXT_SYMBOL] = nextAfterContext;
  }
}
function runWithOpenNextRequestContext({ isISRRevalidation, waitUntil, requestId = Math.random().toString(36) }, fn) {
  return globalThis.__openNextAls.run({
    requestId,
    pendingPromiseRunner: new DetachedPromiseRunner(),
    isISRRevalidation,
    waitUntil,
    writtenTags: /* @__PURE__ */ new Set(),
    requestCache: new RequestCache()
  }, async () => {
    provideNextAfterProvider();
    let result;
    try {
      result = await fn();
    } finally {
      await awaitAllDetachedPromise();
    }
    return result;
  });
}

// node_modules/@opennextjs/aws/dist/adapters/middleware.js
init_logger();

// node_modules/@opennextjs/aws/dist/core/createGenericHandler.js
init_logger();

// node_modules/@opennextjs/aws/dist/core/resolve.js
async function resolveConverter(converter2) {
  if (typeof converter2 === "function") {
    return converter2();
  }
  const m_1 = await Promise.resolve().then(() => (init_edge(), edge_exports));
  return m_1.default;
}
async function resolveWrapper(wrapper) {
  if (typeof wrapper === "function") {
    return wrapper();
  }
  const m_1 = await Promise.resolve().then(() => (init_cloudflare_edge(), cloudflare_edge_exports));
  return m_1.default;
}
async function resolveOriginResolver(originResolver) {
  if (typeof originResolver === "function") {
    return originResolver();
  }
  const m_1 = await Promise.resolve().then(() => (init_pattern_env(), pattern_env_exports));
  return m_1.default;
}
async function resolveAssetResolver(assetResolver) {
  if (typeof assetResolver === "function") {
    return assetResolver();
  }
  const m_1 = await Promise.resolve().then(() => (init_dummy(), dummy_exports));
  return m_1.default;
}
async function resolveProxyRequest(proxyRequest) {
  if (typeof proxyRequest === "function") {
    return proxyRequest();
  }
  const m_1 = await Promise.resolve().then(() => (init_fetch(), fetch_exports));
  return m_1.default;
}

// node_modules/@opennextjs/aws/dist/core/createGenericHandler.js
async function createGenericHandler(handler3) {
  const config = await import("./open-next.config.mjs").then((m) => m.default);
  globalThis.openNextConfig = config;
  const handlerConfig = config[handler3.type];
  const override = handlerConfig && "override" in handlerConfig ? handlerConfig.override : void 0;
  const converter2 = await resolveConverter(override?.converter);
  const { name, wrapper } = await resolveWrapper(override?.wrapper);
  debug("Using wrapper", name);
  return wrapper(handler3.handler, converter2);
}

// node_modules/@opennextjs/aws/dist/core/routing/util.js
import crypto2 from "node:crypto";
import { parse as parseQs, stringify as stringifyQs } from "node:querystring";

// node_modules/@opennextjs/aws/dist/adapters/config/index.js
init_logger();
import path from "node:path";
globalThis.__dirname ??= "";
var NEXT_DIR = path.join(__dirname, ".next");
var OPEN_NEXT_DIR = path.join(__dirname, ".open-next");
debug({ NEXT_DIR, OPEN_NEXT_DIR });
var NextConfig = { "env": {}, "webpack": null, "typescript": { "ignoreBuildErrors": false }, "typedRoutes": false, "distDir": ".next", "cleanDistDir": true, "assetPrefix": "", "cacheMaxMemorySize": 52428800, "configOrigin": "next.config.ts", "useFileSystemPublicRoutes": true, "generateEtags": true, "pageExtensions": ["tsx", "ts", "jsx", "js"], "instrumentationClientInject": [], "instrumentationInject": [], "poweredByHeader": true, "compress": true, "images": { "deviceSizes": [640, 750, 828, 1080, 1200, 1920, 2048, 3840], "imageSizes": [32, 48, 64, 96, 128, 256, 384], "path": "/_next/image", "loader": "default", "loaderFile": "", "domains": [], "disableStaticImages": false, "minimumCacheTTL": 14400, "formats": ["image/webp"], "maximumRedirects": 3, "maximumResponseBody": 5e7, "dangerouslyAllowLocalIP": false, "dangerouslyAllowSVG": false, "contentSecurityPolicy": "script-src 'none'; frame-src 'none'; sandbox;", "contentDispositionType": "attachment", "localPatterns": [{ "pathname": "**", "search": "" }], "remotePatterns": [], "qualities": [75], "unoptimized": false, "customCacheHandler": false }, "devIndicators": false, "onDemandEntries": { "maxInactiveAge": 6e4, "pagesBufferLength": 5 }, "basePath": "", "sassOptions": {}, "trailingSlash": false, "i18n": null, "productionBrowserSourceMaps": false, "excludeDefaultMomentLocales": true, "reactProductionProfiling": false, "reactStrictMode": null, "reactMaxHeadersLength": 6e3, "httpAgentOptions": { "keepAlive": true }, "logging": { "serverFunctions": true, "browserToTerminal": "warn" }, "compiler": {}, "expireTime": 31536e3, "staticPageGenerationTimeout": 60, "output": "standalone", "modularizeImports": { "@mui/icons-material": { "transform": "@mui/icons-material/{{member}}" }, "lodash": { "transform": "lodash/{{member}}" } }, "outputFileTracingRoot": "/home/hatch/workspace/projects/ok-client/Ok Client Manager", "enablePrerenderSourceMaps": true, "cacheComponents": false, "cacheLife": { "default": { "stale": 300, "revalidate": 900, "expire": 4294967294 }, "seconds": { "stale": 30, "revalidate": 1, "expire": 60 }, "minutes": { "stale": 300, "revalidate": 60, "expire": 3600 }, "hours": { "stale": 300, "revalidate": 3600, "expire": 86400 }, "days": { "stale": 300, "revalidate": 86400, "expire": 604800 }, "weeks": { "stale": 300, "revalidate": 604800, "expire": 2592e3 }, "max": { "stale": 300, "revalidate": 2592e3, "expire": 31536e3 } }, "cacheHandlers": {}, "deprecated": {}, "experimental": { "agentUpgrade": "security", "agentFeedback": false, "coldCacheBadge": false, "collapseAdapterRoutes": true, "devValidationWorker": true, "useSkewCookie": false, "cssChunking": true, "multiZoneDraftMode": false, "appNavFailHandling": false, "parallelRouteMetadata": false, "prerenderEarlyExit": true, "serverMinification": true, "linkNoTouchStart": false, "caseSensitiveRoutes": false, "cachedNavigations": false, "dynamicOnHover": false, "reactBrowserBailout": true, "useOffline": false, "varyParams": true, "optimisticRouting": true, "concurrentRouterQueue": false, "instrumentationClientRouterTransitionEvents": false, "prefetchInlining": { "maxSize": 2048, "maxBundleSize": 10240 }, "preloadEntriesOnStart": true, "clientRouterFilter": true, "clientRouterFilterRedirects": false, "fetchCacheKeyPrefix": "", "proxyPrefetch": "flexible", "optimisticClientCache": true, "manualClientBasePath": false, "cpus": 3, "memoryBasedWorkersCount": false, "imgOptConcurrency": null, "imgOptOperationCache": null, "imgOptTimeoutInSeconds": 7, "imgOptMaxInputPixels": 268402689, "imgOptSequentialRead": null, "imgOptMozjpeg": true, "imgOptSafeMode": { "nextImage": false }, "isrFlushToDisk": true, "workerThreads": false, "optimizeCss": false, "nextScriptWorkers": false, "scrollRestoration": false, "externalDir": false, "devMemoryThresholdRestart": true, "disableOptimizedLoading": false, "gzipSize": true, "craCompat": false, "esmExternals": true, "fullySpecified": false, "swcTraceProfiling": false, "forceSwcTransforms": false, "requestInsights": false, "largePageDataBytes": 128e3, "typedEnv": false, "parallelServerCompiles": false, "parallelServerBuildTraces": false, "ppr": false, "authInterrupts": false, "webpackMemoryOptimizations": false, "optimizeServerReact": true, "strictRouteTypes": false, "useTypeScriptCli": true, "removeUncaughtErrorAndRejectionListeners": false, "validateRSCRequestHeaders": true, "staleTimes": { "dynamic": 0, "static": 300 }, "reactDebugChannel": true, "serverComponentsHmrCache": true, "serverComponentsHmrCancellation": false, "staticGenerationMaxConcurrency": 8, "staticGenerationMinPagesPerWorker": 25, "transitionIndicator": false, "gestureTransition": false, "hydrationChangeEvent": false, "prepareNavigation": false, "inlineCss": false, "useCache": false, "durableUseCacheEntries": true, "useCacheStaticRootParamTracking": false, "globalNotFound": false, "explicitParallelRouteChildren": true, "strictRouteMatching": true, "browserDebugInfoInTerminal": "warn", "disableResumeDataCacheCompression": false, "proxyClientMaxBodySize": 10485760, "hideLogsAfterAbort": false, "mcpServer": true, "exposeRuntimeErrorsToHMR": false, "turbopackFileSystemCacheForDev": true, "turbopackFileSystemCacheForBuild": true, "turbopackStaleOutputMaxAge": 6048e5, "turbopackInferModuleSideEffects": true, "turbopackPluginRuntimeStrategy": "childProcesses", "turbopackSharedRuntime": true, "optimizePackageImports": ["lucide-react", "date-fns", "lodash-es", "ramda", "antd", "react-bootstrap", "ahooks", "@ant-design/icons", "@headlessui/react", "@headlessui-float/react", "@heroicons/react/20/solid", "@heroicons/react/24/solid", "@heroicons/react/24/outline", "@visx/visx", "@tremor/react", "rxjs", "@mui/material", "@mui/icons-material", "recharts", "react-use", "effect", "@effect/schema", "@effect/platform", "@effect/platform-node", "@effect/platform-browser", "@effect/platform-bun", "@effect/sql", "@effect/sql-mssql", "@effect/sql-mysql2", "@effect/sql-pg", "@effect/sql-sqlite-node", "@effect/sql-sqlite-bun", "@effect/sql-sqlite-wasm", "@effect/sql-sqlite-react-native", "@effect/rpc", "@effect/rpc-http", "@effect/typeclass", "@effect/experimental", "@effect/opentelemetry", "@material-ui/core", "@material-ui/icons", "@tabler/icons-react", "mui-core", "react-icons/ai", "react-icons/bi", "react-icons/bs", "react-icons/cg", "react-icons/ci", "react-icons/di", "react-icons/fa", "react-icons/fa6", "react-icons/fc", "react-icons/fi", "react-icons/gi", "react-icons/go", "react-icons/gr", "react-icons/hi", "react-icons/hi2", "react-icons/im", "react-icons/io", "react-icons/io5", "react-icons/lia", "react-icons/lib", "react-icons/lu", "react-icons/md", "react-icons/pi", "react-icons/ri", "react-icons/rx", "react-icons/si", "react-icons/sl", "react-icons/tb", "react-icons/tfi", "react-icons/ti", "react-icons/vsc", "react-icons/wi"], "turbopackMemoryEvictionMode": "auto", "turbopackGcOptions": {}, "turbopackMinifyBeforeChunking": true, "useCacheTimeout": 54, "instantInsights": { "validationLevel": "warning" }, "trustHostHeader": false, "isExperimentalCompile": false }, "htmlLimitedBots": "[\\w-]-Google|Google-[\\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight", "bundlePagesRouterDependencies": false, "configFileName": "next.config.ts", "partialPrefetching": false, "turbopack": { "rules": { "*.css": { "loaders": ["@tailwindcss/turbopack"], "as": "*.css" } }, "resolveAlias": { "next-intl/config": "./src/i18n/request.ts" }, "root": "/home/hatch/workspace/projects/ok-client/Ok Client Manager" }, "repoRoot": "/home/hatch/workspace/projects/ok-client/Ok Client Manager", "distDirRoot": ".next" };
var BuildId = "Wlh72dC6gm8TisPDd6ldh";
var RoutesManifest = { "basePath": "", "caseSensitive": false, "rewrites": { "beforeFiles": [], "afterFiles": [], "fallback": [] }, "redirects": [{ "source": "/:path+/", "destination": "/:path+", "internal": true, "priority": true, "statusCode": 308, "regex": "^(?:/((?:[^/]+?)(?:/(?:[^/]+?))*))/$" }], "routes": { "static": [{ "page": "/", "regex": "^/(?:/)?$", "routeKeys": {}, "namedRegex": "^/(?:/)?$" }, { "page": "/_global-error", "regex": "^/_global\\-error(?:/)?$", "routeKeys": {}, "namedRegex": "^/_global\\-error(?:/)?$" }, { "page": "/_not-found", "regex": "^/_not\\-found(?:/)?$", "routeKeys": {}, "namedRegex": "^/_not\\-found(?:/)?$" }, { "page": "/api/auth/biometric/enroll", "regex": "^/api/auth/biometric/enroll(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/biometric/enroll(?:/)?$" }, { "page": "/api/auth/biometric/login", "regex": "^/api/auth/biometric/login(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/biometric/login(?:/)?$" }, { "page": "/api/auth/biometric/revoke", "regex": "^/api/auth/biometric/revoke(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/biometric/revoke(?:/)?$" }, { "page": "/api/auth/credentials", "regex": "^/api/auth/credentials(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/credentials(?:/)?$" }, { "page": "/api/auth/login", "regex": "^/api/auth/login(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/login(?:/)?$" }, { "page": "/api/auth/logout", "regex": "^/api/auth/logout(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/logout(?:/)?$" }, { "page": "/api/auth/me", "regex": "^/api/auth/me(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/me(?:/)?$" }, { "page": "/api/auth/notifications", "regex": "^/api/auth/notifications(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/notifications(?:/)?$" }, { "page": "/api/auth/outbox/retry", "regex": "^/api/auth/outbox/retry(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/outbox/retry(?:/)?$" }, { "page": "/api/auth/phone/verify/confirm", "regex": "^/api/auth/phone/verify/confirm(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/phone/verify/confirm(?:/)?$" }, { "page": "/api/auth/phone/verify/request", "regex": "^/api/auth/phone/verify/request(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/phone/verify/request(?:/)?$" }, { "page": "/api/auth/recover/password/confirm", "regex": "^/api/auth/recover/password/confirm(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/recover/password/confirm(?:/)?$" }, { "page": "/api/auth/recover/password/request", "regex": "^/api/auth/recover/password/request(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/recover/password/request(?:/)?$" }, { "page": "/api/auth/recover/username", "regex": "^/api/auth/recover/username(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/recover/username(?:/)?$" }, { "page": "/api/auth/register", "regex": "^/api/auth/register(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/register(?:/)?$" }, { "page": "/api/auth/signup", "regex": "^/api/auth/signup(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/auth/signup(?:/)?$" }, { "page": "/api/cron/reminders", "regex": "^/api/cron/reminders(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/cron/reminders(?:/)?$" }, { "page": "/api/data", "regex": "^/api/data(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/data(?:/)?$" }, { "page": "/api/messaging/accounts", "regex": "^/api/messaging/accounts(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/accounts(?:/)?$" }, { "page": "/api/messaging/activity", "regex": "^/api/messaging/activity(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/activity(?:/)?$" }, { "page": "/api/messaging/aliases", "regex": "^/api/messaging/aliases(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/aliases(?:/)?$" }, { "page": "/api/messaging/messages", "regex": "^/api/messaging/messages(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/messages(?:/)?$" }, { "page": "/api/messaging/post-action", "regex": "^/api/messaging/post\\-action(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/post\\-action(?:/)?$" }, { "page": "/api/messaging/read", "regex": "^/api/messaging/read(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/read(?:/)?$" }, { "page": "/api/messaging/upload", "regex": "^/api/messaging/upload(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/messaging/upload(?:/)?$" }, { "page": "/api/notify-manager", "regex": "^/api/notify\\-manager(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/notify\\-manager(?:/)?$" }, { "page": "/api/ollama-chat", "regex": "^/api/ollama\\-chat(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/ollama\\-chat(?:/)?$" }, { "page": "/api/posts", "regex": "^/api/posts(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/posts(?:/)?$" }, { "page": "/api/stripe/checkout", "regex": "^/api/stripe/checkout(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/stripe/checkout(?:/)?$" }, { "page": "/api/stripe/portal", "regex": "^/api/stripe/portal(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/stripe/portal(?:/)?$" }, { "page": "/api/stripe/webhook", "regex": "^/api/stripe/webhook(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/stripe/webhook(?:/)?$" }, { "page": "/api/web-search", "regex": "^/api/web\\-search(?:/)?$", "routeKeys": {}, "namedRegex": "^/api/web\\-search(?:/)?$" }, { "page": "/dashboard", "regex": "^/dashboard(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard(?:/)?$" }, { "page": "/dashboard/calendar", "regex": "^/dashboard/calendar(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard/calendar(?:/)?$" }, { "page": "/dashboard/chat", "regex": "^/dashboard/chat(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard/chat(?:/)?$" }, { "page": "/dashboard/clients", "regex": "^/dashboard/clients(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard/clients(?:/)?$" }, { "page": "/dashboard/notifications", "regex": "^/dashboard/notifications(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard/notifications(?:/)?$" }, { "page": "/dashboard/posts", "regex": "^/dashboard/posts(?:/)?$", "routeKeys": {}, "namedRegex": "^/dashboard/posts(?:/)?$" }, { "page": "/favicon.ico", "regex": "^/favicon\\.ico(?:/)?$", "routeKeys": {}, "namedRegex": "^/favicon\\.ico(?:/)?$" }, { "page": "/login", "regex": "^/login(?:/)?$", "routeKeys": {}, "namedRegex": "^/login(?:/)?$" }, { "page": "/recover", "regex": "^/recover(?:/)?$", "routeKeys": {}, "namedRegex": "^/recover(?:/)?$" }, { "page": "/settings", "regex": "^/settings(?:/)?$", "routeKeys": {}, "namedRegex": "^/settings(?:/)?$" }, { "page": "/signup", "regex": "^/signup(?:/)?$", "routeKeys": {}, "namedRegex": "^/signup(?:/)?$" }], "dynamic": [{ "page": "/api/clients/[id]/remind", "regex": "^/api/clients/([^/]+?)/remind(?:/)?$", "routeKeys": { "nxtPid": "nxtPid" }, "namedRegex": "^/api/clients/(?<nxtPid>[^/]+?)/remind(?:/)?$" }, { "page": "/api/messaging/files/[fileId]", "regex": "^/api/messaging/files/([^/]+?)(?:/)?$", "routeKeys": { "nxtPfileId": "nxtPfileId" }, "namedRegex": "^/api/messaging/files/(?<nxtPfileId>[^/]+?)(?:/)?$" }, { "page": "/api/posts/[id]", "regex": "^/api/posts/([^/]+?)(?:/)?$", "routeKeys": { "nxtPid": "nxtPid" }, "namedRegex": "^/api/posts/(?<nxtPid>[^/]+?)(?:/)?$" }, { "page": "/api/posts/[id]/whatsapp-share", "regex": "^/api/posts/([^/]+?)/whatsapp\\-share(?:/)?$", "routeKeys": { "nxtPid": "nxtPid" }, "namedRegex": "^/api/posts/(?<nxtPid>[^/]+?)/whatsapp\\-share(?:/)?$" }, { "page": "/review/[public_token]", "regex": "^/review/([^/]+?)(?:/)?$", "routeKeys": { "nxtPpublic_token": "nxtPpublic_token" }, "namedRegex": "^/review/(?<nxtPpublic_token>[^/]+?)(?:/)?$" }], "data": { "static": [], "dynamic": [] } }, "locales": [] };
var ConfigHeaders = [];
var PrerenderManifest = { "version": 4, "routes": { "/_global-error": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 9448, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/_global-error", "dataRoute": "/_global-error.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/_not-found": { "initialStatus": 404, "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 23334, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/_not-found", "dataRoute": "/_not-found.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/dashboard/calendar": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 62229, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/dashboard/calendar", "dataRoute": "/dashboard/calendar.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/dashboard/chat": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 38861, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/dashboard/chat", "dataRoute": "/dashboard/chat.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/dashboard/notifications": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 36847, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/dashboard/notifications", "dataRoute": "/dashboard/notifications.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/dashboard/posts": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 43345, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/dashboard/posts", "dataRoute": "/dashboard/posts.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/favicon.ico": { "initialHeaders": { "cache-control": "public, max-age=0, must-revalidate", "content-type": "image/x-icon", "x-next-cache-tags": "_N_T_/layout,_N_T_/favicon.ico/layout,_N_T_/favicon.ico/route,_N_T_/favicon.ico" }, "routeType": "route", "response": "complete", "compute": "static", "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/favicon.ico", "dataRoute": null, "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/login": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 26734, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/login", "dataRoute": "/login.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/recover": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 22351, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/recover", "dataRoute": "/recover.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] }, "/signup": { "routeType": "page", "response": "complete", "compute": "static", "htmlSize": 23069, "experimentalBypassFor": [{ "type": "header", "key": "next-action" }, { "type": "header", "key": "content-type", "value": "multipart/form-data;.*" }], "initialRevalidateSeconds": false, "srcRoute": "/signup", "dataRoute": "/signup.rsc", "allowHeader": ["host", "x-matched-path", "x-prerender-revalidate", "x-prerender-revalidate-if-generated", "x-next-revalidated-tags", "x-next-revalidate-tag-token"] } }, "dynamicRoutes": {}, "notFoundRoutes": [], "preview": { "previewModeId": "758a10a00559c56c11a6f0f6e6fc431f", "previewModeSigningKey": "79a0f74544b64809648c2425088f2d67be0741a3b4331d310db16ed044159999", "previewModeEncryptionKey": "1fba7514d75d8785232fd11140cc183ecb30f24aa484fc77090dfa66285a3de7" } };
var MiddlewareManifest = { "version": 3, "middleware": { "/": { "files": ["server/edge/chunks/node_modules_next_dist_esm_build_templates_edge-wrapper_0_kjzx3beo6lz.js", "server/edge/chunks/[root-of-the-server]__1fxobst3qjepb._.js", "server/edge/chunks/turbopack-node_modules_next_dist_esm_build_templates_edge-wrapper_0ini9h3smby7-.js"], "name": "middleware", "page": "/", "entrypoint": "server/edge/chunks/turbopack-node_modules_next_dist_esm_build_templates_edge-wrapper_0ini9h3smby7-.js", "matchers": [{ "regexp": "^(?:\\/(_next\\/data\\/[^/]{1,}))?(?:\\/((?!_next\\/static|_next\\/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*))(\\.json|\\.rsc|\\.segments\\/.+\\.segment\\.rsc)?[\\/#\\?]?$", "originalSource": "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)" }], "wasm": [], "assets": [], "env": { "__NEXT_BUILD_ID": "Wlh72dC6gm8TisPDd6ldh", "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY": "/xsmF89xWHtvbAASJwAiZWVMdU6v8Ghidw3PHF3xqaQ=", "__NEXT_PREVIEW_MODE_ID": "758a10a00559c56c11a6f0f6e6fc431f", "__NEXT_PREVIEW_MODE_ENCRYPTION_KEY": "1fba7514d75d8785232fd11140cc183ecb30f24aa484fc77090dfa66285a3de7", "__NEXT_PREVIEW_MODE_SIGNING_KEY": "79a0f74544b64809648c2425088f2d67be0741a3b4331d310db16ed044159999" } } }, "sortedMiddleware": ["/"], "functions": {} };
var AppPathsManifest = { "/_global-error/page": "app/_global-error/page.js", "/_not-found/page": "app/_not-found/page.js", "/api/auth/biometric/enroll/route": "app/api/auth/biometric/enroll/route.js", "/api/auth/biometric/login/route": "app/api/auth/biometric/login/route.js", "/api/auth/biometric/revoke/route": "app/api/auth/biometric/revoke/route.js", "/api/auth/credentials/route": "app/api/auth/credentials/route.js", "/api/auth/login/route": "app/api/auth/login/route.js", "/api/auth/logout/route": "app/api/auth/logout/route.js", "/api/auth/me/route": "app/api/auth/me/route.js", "/api/auth/notifications/route": "app/api/auth/notifications/route.js", "/api/auth/outbox/retry/route": "app/api/auth/outbox/retry/route.js", "/api/auth/phone/verify/confirm/route": "app/api/auth/phone/verify/confirm/route.js", "/api/auth/phone/verify/request/route": "app/api/auth/phone/verify/request/route.js", "/api/auth/recover/password/confirm/route": "app/api/auth/recover/password/confirm/route.js", "/api/auth/recover/password/request/route": "app/api/auth/recover/password/request/route.js", "/api/auth/recover/username/route": "app/api/auth/recover/username/route.js", "/api/auth/register/route": "app/api/auth/register/route.js", "/api/auth/signup/route": "app/api/auth/signup/route.js", "/api/clients/[id]/remind/route": "app/api/clients/[id]/remind/route.js", "/api/cron/reminders/route": "app/api/cron/reminders/route.js", "/api/data/route": "app/api/data/route.js", "/api/messaging/accounts/route": "app/api/messaging/accounts/route.js", "/api/messaging/activity/route": "app/api/messaging/activity/route.js", "/api/messaging/aliases/route": "app/api/messaging/aliases/route.js", "/api/messaging/files/[fileId]/route": "app/api/messaging/files/[fileId]/route.js", "/api/messaging/messages/route": "app/api/messaging/messages/route.js", "/api/messaging/post-action/route": "app/api/messaging/post-action/route.js", "/api/messaging/read/route": "app/api/messaging/read/route.js", "/api/messaging/upload/route": "app/api/messaging/upload/route.js", "/api/notify-manager/route": "app/api/notify-manager/route.js", "/api/ollama-chat/route": "app/api/ollama-chat/route.js", "/api/posts/[id]/route": "app/api/posts/[id]/route.js", "/api/posts/[id]/whatsapp-share/route": "app/api/posts/[id]/whatsapp-share/route.js", "/api/posts/route": "app/api/posts/route.js", "/api/stripe/checkout/route": "app/api/stripe/checkout/route.js", "/api/stripe/portal/route": "app/api/stripe/portal/route.js", "/api/stripe/webhook/route": "app/api/stripe/webhook/route.js", "/api/web-search/route": "app/api/web-search/route.js", "/dashboard/calendar/page": "app/dashboard/calendar/page.js", "/dashboard/chat/page": "app/dashboard/chat/page.js", "/dashboard/clients/page": "app/dashboard/clients/page.js", "/dashboard/notifications/page": "app/dashboard/notifications/page.js", "/dashboard/page": "app/dashboard/page.js", "/dashboard/posts/page": "app/dashboard/posts/page.js", "/favicon.ico/route": "app/favicon.ico/route.js", "/login/page": "app/login/page.js", "/page": "app/page.js", "/recover/page": "app/recover/page.js", "/review/[public_token]/page": "app/review/[public_token]/page.js", "/settings/page": "app/settings/page.js", "/signup/page": "app/signup/page.js" };
var AppPathRoutesManifest = { "/_global-error/page": "/_global-error", "/_not-found/page": "/_not-found", "/api/auth/biometric/enroll/route": "/api/auth/biometric/enroll", "/api/auth/biometric/login/route": "/api/auth/biometric/login", "/api/auth/biometric/revoke/route": "/api/auth/biometric/revoke", "/api/auth/credentials/route": "/api/auth/credentials", "/api/auth/login/route": "/api/auth/login", "/api/auth/logout/route": "/api/auth/logout", "/api/auth/me/route": "/api/auth/me", "/api/auth/notifications/route": "/api/auth/notifications", "/api/auth/outbox/retry/route": "/api/auth/outbox/retry", "/api/auth/phone/verify/confirm/route": "/api/auth/phone/verify/confirm", "/api/auth/phone/verify/request/route": "/api/auth/phone/verify/request", "/api/auth/recover/password/confirm/route": "/api/auth/recover/password/confirm", "/api/auth/recover/password/request/route": "/api/auth/recover/password/request", "/api/auth/recover/username/route": "/api/auth/recover/username", "/api/auth/register/route": "/api/auth/register", "/api/auth/signup/route": "/api/auth/signup", "/api/clients/[id]/remind/route": "/api/clients/[id]/remind", "/api/cron/reminders/route": "/api/cron/reminders", "/api/data/route": "/api/data", "/api/messaging/accounts/route": "/api/messaging/accounts", "/api/messaging/activity/route": "/api/messaging/activity", "/api/messaging/aliases/route": "/api/messaging/aliases", "/api/messaging/files/[fileId]/route": "/api/messaging/files/[fileId]", "/api/messaging/messages/route": "/api/messaging/messages", "/api/messaging/post-action/route": "/api/messaging/post-action", "/api/messaging/read/route": "/api/messaging/read", "/api/messaging/upload/route": "/api/messaging/upload", "/api/notify-manager/route": "/api/notify-manager", "/api/ollama-chat/route": "/api/ollama-chat", "/api/posts/[id]/route": "/api/posts/[id]", "/api/posts/[id]/whatsapp-share/route": "/api/posts/[id]/whatsapp-share", "/api/posts/route": "/api/posts", "/api/stripe/checkout/route": "/api/stripe/checkout", "/api/stripe/portal/route": "/api/stripe/portal", "/api/stripe/webhook/route": "/api/stripe/webhook", "/api/web-search/route": "/api/web-search", "/dashboard/calendar/page": "/dashboard/calendar", "/dashboard/chat/page": "/dashboard/chat", "/dashboard/clients/page": "/dashboard/clients", "/dashboard/notifications/page": "/dashboard/notifications", "/dashboard/page": "/dashboard", "/dashboard/posts/page": "/dashboard/posts", "/favicon.ico/route": "/favicon.ico", "/login/page": "/login", "/page": "/", "/recover/page": "/recover", "/review/[public_token]/page": "/review/[public_token]", "/settings/page": "/settings", "/signup/page": "/signup" };
var FunctionsConfigManifest = { "version": 1, "functions": {} };
var PagesManifest = { "/404": "pages/404.html", "/500": "pages/500.html" };
process.env.NEXT_BUILD_ID = BuildId;
process.env.OPEN_NEXT_BUILD_ID = "Wlh72dC6gm8TisPDd6ldh";
process.env.NEXT_PREVIEW_MODE_ID = PrerenderManifest?.preview?.previewModeId;

// node_modules/@opennextjs/aws/dist/http/openNextResponse.js
init_logger();
import { Transform } from "node:stream";

// node_modules/@opennextjs/aws/dist/utils/cacheHeaders.js
var CACHE_CONTROL_HEADER = "cache-control";
var NEXT_POSTPONED_HEADER = "x-nextjs-postponed";
var OPEN_NEXT_CACHE_HEADER = "x-opennext-cache";
var CACHE_TAGS_HEADER = "x-next-cache-tags";
var ISR_HEADER = "x-isr";
var PRERENDER_REVALIDATE_HEADER = "x-prerender-revalidate";
var NO_STORE_CACHE_CONTROL = "private, no-cache, no-store, max-age=0, must-revalidate";
var PREVIEW_MODE_COOKIES = ["__prerender_bypass", "__next_preview_data"];
function hasPreviewModeCookie(cookie) {
  return !!cookie && PREVIEW_MODE_COOKIES.some((name) => cookie.includes(name));
}
var RESTRICTIVE_DIRECTIVES = ["private", "no-store", "no-cache"];
function cacheDirectives(value) {
  return value.replace(/"(?:[^"\\]|\\.)*"/g, '""').toLowerCase().split(",").map((directive) => directive.trim());
}
function resolveCacheControl(existing, preferred) {
  const preferredValue = String(preferred);
  if (existing === void 0) {
    return preferredValue;
  }
  const existingValue = String(existing);
  const kept = cacheDirectives(existingValue);
  const wanted = cacheDirectives(preferredValue);
  if (!kept.some((directive) => RESTRICTIVE_DIRECTIVES.includes(directive)) || wanted.includes("no-store")) {
    return preferredValue;
  }
  if (kept.includes("no-store")) {
    return existingValue;
  }
  const usePreferred = wanted.includes("private") || !kept.includes("private") && wanted.includes("no-cache");
  const [value, directives] = usePreferred ? [preferredValue, wanted] : [existingValue, kept];
  const needsNoCache = (kept.includes("no-cache") || wanted.includes("no-cache")) && !directives.includes("no-cache");
  return needsNoCache ? `${value}, no-cache` : value;
}
function fixCacheControlForError(headers, statusCode) {
  if (process.env.OPEN_NEXT_DANGEROUSLY_SET_ERROR_HEADERS === "true") {
    return;
  }
  if (statusCode === 404 || statusCode === 500) {
    headers[CACHE_CONTROL_HEADER] = NO_STORE_CACHE_CONTROL;
  }
}

// node_modules/@opennextjs/aws/dist/http/openNextResponse.js
init_util();

// node_modules/@opennextjs/aws/dist/core/routing/util.js
init_util();
init_logger();
import { ReadableStream as ReadableStream3 } from "node:stream/web";

// node_modules/@opennextjs/aws/dist/utils/binary.js
var commonBinaryMimeTypes = /* @__PURE__ */ new Set([
  "application/octet-stream",
  // Docs
  "application/epub+zip",
  "application/msword",
  "application/pdf",
  "application/rtf",
  "application/vnd.amazon.ebook",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  // Fonts
  "font/otf",
  "font/woff",
  "font/woff2",
  // Images
  "image/bmp",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/tiff",
  "image/vnd.microsoft.icon",
  "image/webp",
  // Audio
  "audio/3gpp",
  "audio/aac",
  "audio/basic",
  "audio/flac",
  "audio/mpeg",
  "audio/ogg",
  "audio/wavaudio/webm",
  "audio/x-aiff",
  "audio/x-midi",
  "audio/x-wav",
  // Video
  "video/3gpp",
  "video/mp2t",
  "video/mpeg",
  "video/ogg",
  "video/quicktime",
  "video/webm",
  "video/x-msvideo",
  // Archives
  "application/java-archive",
  "application/vnd.apple.installer+xml",
  "application/x-7z-compressed",
  "application/x-apple-diskimage",
  "application/x-bzip",
  "application/x-bzip2",
  "application/x-gzip",
  "application/x-java-archive",
  "application/x-rar-compressed",
  "application/x-tar",
  "application/x-zip",
  "application/zip",
  // Serialized data
  "application/x-protobuf"
]);
function isBinaryContentType(contentType) {
  if (!contentType)
    return false;
  const value = contentType.split(";")[0];
  return commonBinaryMimeTypes.has(value);
}

// node_modules/@opennextjs/aws/dist/core/routing/i18n/index.js
init_stream();
init_logger();

// node_modules/@opennextjs/aws/dist/core/routing/i18n/accept-header.js
function parse(raw, preferences, options) {
  const lowers = /* @__PURE__ */ new Map();
  const header = raw.replace(/[ \t]/g, "");
  if (preferences) {
    let pos = 0;
    for (const preference of preferences) {
      const lower = preference.toLowerCase();
      lowers.set(lower, { orig: preference, pos: pos++ });
      if (options.prefixMatch) {
        const parts2 = lower.split("-");
        while (parts2.pop(), parts2.length > 0) {
          const joined = parts2.join("-");
          if (!lowers.has(joined)) {
            lowers.set(joined, { orig: preference, pos: pos++ });
          }
        }
      }
    }
  }
  const parts = header.split(",");
  const selections = [];
  const map = /* @__PURE__ */ new Set();
  for (let i = 0; i < parts.length; ++i) {
    const part = parts[i];
    if (!part) {
      continue;
    }
    const params = part.split(";");
    if (params.length > 2) {
      throw new Error(`Invalid ${options.type} header`);
    }
    const token = params[0].toLowerCase();
    if (!token) {
      throw new Error(`Invalid ${options.type} header`);
    }
    const selection = { token, pos: i, q: 1 };
    if (preferences && lowers.has(token)) {
      selection.pref = lowers.get(token).pos;
    }
    map.add(selection.token);
    if (params.length === 2) {
      const q = params[1];
      const [key, value] = q.split("=");
      if (!value || key !== "q" && key !== "Q") {
        throw new Error(`Invalid ${options.type} header`);
      }
      const score = Number.parseFloat(value);
      if (score === 0) {
        continue;
      }
      if (Number.isFinite(score) && score <= 1 && score >= 1e-3) {
        selection.q = score;
      }
    }
    selections.push(selection);
  }
  selections.sort((a, b) => {
    if (b.q !== a.q) {
      return b.q - a.q;
    }
    if (b.pref !== a.pref) {
      if (a.pref === void 0) {
        return 1;
      }
      if (b.pref === void 0) {
        return -1;
      }
      return a.pref - b.pref;
    }
    return a.pos - b.pos;
  });
  const values = selections.map((selection) => selection.token);
  if (!preferences || !preferences.length) {
    return values;
  }
  const preferred = [];
  for (const selection of values) {
    if (selection === "*") {
      for (const [preference, value] of lowers) {
        if (!map.has(preference)) {
          preferred.push(value.orig);
        }
      }
    } else {
      const lower = selection.toLowerCase();
      if (lowers.has(lower)) {
        preferred.push(lowers.get(lower).orig);
      }
    }
  }
  return preferred;
}
function acceptLanguage(header = "", preferences) {
  return parse(header, preferences, {
    type: "accept-language",
    prefixMatch: true
  })[0] || void 0;
}

// node_modules/@opennextjs/aws/dist/core/routing/i18n/index.js
function findLocale(value) {
  if (!value)
    return void 0;
  const lowercasedValue = value.toLowerCase();
  return NextConfig.i18n?.locales.find((locale) => locale.toLowerCase() === lowercasedValue);
}
function findPathLocale(path3) {
  return findLocale(path3.split("/", 2)[1]);
}
function isLocalizedPath(path3) {
  return findPathLocale(path3) !== void 0;
}
function getAcceptPreferredLocale(internalEvent, i18n) {
  try {
    return acceptLanguage(internalEvent.headers["accept-language"], i18n.locales);
  } catch {
    return void 0;
  }
}
function normalizeDomainHost(host) {
  return host.split(":", 1)[0].toLowerCase();
}
function detectDomainLocale({ hostname, detectedLocale }) {
  const i18n = NextConfig.i18n;
  const domains = i18n?.domains;
  if (!domains) {
    return;
  }
  const lowercasedLocale = detectedLocale?.toLowerCase();
  const requestHostname = hostname && normalizeDomainHost(hostname);
  for (const domain of domains) {
    if (requestHostname === normalizeDomainHost(domain.domain) || lowercasedLocale === domain.defaultLocale.toLowerCase() || domain.locales?.some((locale) => lowercasedLocale === locale.toLowerCase())) {
      return domain;
    }
  }
}
function detectLocale(internalEvent, i18n, localeSource) {
  const domainLocale = detectDomainLocale({
    hostname: internalEvent.headers.host
  });
  if (localeSource === "default" || i18n.localeDetection === false) {
    return domainLocale?.defaultLocale ?? i18n.defaultLocale;
  }
  const cookiesLocale = findLocale(internalEvent.cookies.NEXT_LOCALE);
  const preferredLocale = getAcceptPreferredLocale(internalEvent, i18n);
  debug({
    cookiesLocale,
    preferredLocale,
    defaultLocale: i18n.defaultLocale,
    domainLocale
  });
  return domainLocale?.defaultLocale ?? cookiesLocale ?? preferredLocale ?? i18n.defaultLocale;
}
function localizePath(internalEvent) {
  const { rawPath } = internalEvent;
  if (!NextConfig.i18n)
    return rawPath;
  const basePath = NextConfig.basePath;
  const prefix = basePath && (rawPath === basePath || rawPath.startsWith(`${basePath}/`)) ? basePath : "";
  return prefix + localizePathname(internalEvent, rawPath.slice(prefix.length));
}
function getRequestLocale(internalEvent, rawPath) {
  const i18n = NextConfig.i18n;
  if (!i18n)
    return void 0;
  return findPathLocale(removeBasePath(rawPath)) ?? findPathLocale(removeBasePath(internalEvent.rawPath)) ?? detectLocale(internalEvent, i18n, "default");
}
function localizePathname(internalEvent, pathname) {
  const i18n = NextConfig.i18n;
  if (!i18n || isLocalizedPath(pathname)) {
    return pathname;
  }
  return `/${detectLocale(internalEvent, i18n, "default")}${pathname}`;
}
function handleLocaleRedirect(internalEvent) {
  const i18n = NextConfig.i18n;
  if (!i18n || i18n.localeDetection === false || internalEvent.rawPath !== "/") {
    return false;
  }
  const preferredLocale = getAcceptPreferredLocale(internalEvent, i18n);
  const detectedLocale = detectLocale(internalEvent, i18n, "preferred");
  const domainLocale = detectDomainLocale({
    hostname: internalEvent.headers.host
  });
  const preferredDomain = detectDomainLocale({
    detectedLocale: preferredLocale
  });
  if (domainLocale && preferredDomain) {
    const isPDomain = preferredDomain.domain === domainLocale.domain;
    const isPLocale = preferredDomain.defaultLocale === preferredLocale;
    if (!isPDomain || !isPLocale) {
      const scheme = `http${preferredDomain.http ? "" : "s"}`;
      const rlocale = isPLocale ? "" : preferredLocale;
      return {
        type: "core",
        statusCode: 307,
        headers: {
          Location: `${scheme}://${preferredDomain.domain}/${rlocale}`
        },
        body: emptyReadableStream(),
        isBase64Encoded: false
      };
    }
  }
  const defaultLocale = domainLocale?.defaultLocale ?? i18n.defaultLocale;
  if (detectedLocale.toLowerCase() !== defaultLocale.toLowerCase()) {
    const nextUrl = constructNextUrl(internalEvent.url, `/${detectedLocale}${NextConfig.trailingSlash ? "/" : ""}`);
    const queryString = convertToQueryString(internalEvent.query);
    return {
      type: "core",
      statusCode: 307,
      headers: {
        Location: `${nextUrl}${queryString}`
      },
      body: emptyReadableStream(),
      isBase64Encoded: false
    };
  }
  return false;
}

// node_modules/@opennextjs/aws/dist/core/routing/queue.js
function generateShardId(rawPath, maxConcurrency, prefix) {
  let a = cyrb128(rawPath);
  let t = a += 1831565813;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  const randomFloat = ((t ^ t >>> 14) >>> 0) / 4294967296;
  const randomInt = Math.floor(randomFloat * maxConcurrency);
  return `${prefix}-${randomInt}`;
}
function generateMessageGroupId(rawPath) {
  const maxConcurrency = Number.parseInt(process.env.MAX_REVALIDATE_CONCURRENCY ?? "10");
  return generateShardId(rawPath, maxConcurrency, "revalidate");
}
function cyrb128(str) {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ h1 >>> 18, 597399067);
  h2 = Math.imul(h4 ^ h2 >>> 22, 2869860233);
  h3 = Math.imul(h1 ^ h3 >>> 17, 951274213);
  h4 = Math.imul(h2 ^ h4 >>> 19, 2716044179);
  h1 ^= h2 ^ h3 ^ h4, h2 ^= h1, h3 ^= h1, h4 ^= h1;
  return h1 >>> 0;
}

// node_modules/@opennextjs/aws/dist/core/routing/util.js
function isISRRevalidationRequest(headers) {
  const previewModeId = PrerenderManifest?.preview?.previewModeId;
  return headers[ISR_HEADER] === "1" && !!previewModeId && headers[PRERENDER_REVALIDATE_HEADER] === previewModeId;
}
function isExternal(url, host) {
  if (!url)
    return false;
  const pattern = /^https?:\/\//;
  if (!pattern.test(url))
    return false;
  if (host) {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.host !== host;
    } catch {
      return !url.includes(host);
    }
  }
  return true;
}
function convertFromQueryString(query) {
  if (query === "")
    return {};
  return getQueryFromIterator(new URLSearchParams(query).entries());
}
function getUrlParts(url, isExternal2) {
  const hashIndex = url.indexOf("#");
  const hash = hashIndex === -1 ? "" : url.slice(hashIndex);
  const urlWithoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  if (!isExternal2) {
    const regex2 = /\/([^?]*)\??(.*)/;
    const match3 = urlWithoutHash.match(regex2);
    return {
      hostname: "",
      pathname: urlWithoutHash.startsWith("/") ? `/${match3?.[1] ?? ""}` : "",
      protocol: "",
      queryString: match3?.[2] ?? "",
      hash
    };
  }
  const regex = /^(https?:)\/\/?([^\/\s?]+)(\/[^?]*)?(\?.*)?/;
  const match2 = urlWithoutHash.match(regex);
  if (!match2) {
    throw new Error(`Invalid external URL: ${url}`);
  }
  return {
    protocol: match2[1] ?? "https:",
    hostname: match2[2],
    pathname: match2[3] ?? "",
    queryString: match2[4]?.slice(1) ?? "",
    hash
  };
}
function constructNextUrl(baseUrl, path3) {
  const nextBasePath = NextConfig.basePath ?? "";
  const url = new URL(`${nextBasePath}${path3}`, baseUrl);
  return url.href;
}
function removeBasePath(path3) {
  const basePath = NextConfig.basePath;
  if (!basePath) {
    return path3;
  }
  if (path3 === basePath) {
    return "/";
  }
  return path3.startsWith(`${basePath}/`) ? path3.slice(basePath.length) : path3;
}
function convertToQueryString(query) {
  const searchParams = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((entry) => searchParams.append(key, entry));
    } else {
      searchParams.append(key, value);
    }
  });
  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : "";
}
function getMiddlewareMatch(middlewareManifest2, functionsManifest) {
  if (functionsManifest?.functions?.["/_middleware"]) {
    return functionsManifest.functions["/_middleware"].matchers?.map(({ regexp }) => new RegExp(regexp)) ?? [/.*/];
  }
  const rootMiddleware = middlewareManifest2.middleware["/"];
  if (!rootMiddleware?.matchers)
    return [];
  return rootMiddleware.matchers.map(({ regexp }) => new RegExp(regexp));
}
function escapeRegex(str, { isPath } = {}) {
  const result = str.replaceAll("(.)", "_\xB51_").replaceAll("(..)", "_\xB52_").replaceAll("(...)", "_\xB53_");
  return isPath ? result : result.replaceAll("+", "_\xB54_");
}
function unescapeRegex(str) {
  return str.replaceAll("_\xB51_", "(.)").replaceAll("_\xB52_", "(..)").replaceAll("_\xB53_", "(...)").replaceAll("_\xB54_", "+");
}
function convertBodyToReadableStream(method, body) {
  if (method === "GET" || method === "HEAD")
    return void 0;
  if (!body)
    return void 0;
  return new ReadableStream3({
    start(controller) {
      controller.enqueue(body);
      controller.close();
    }
  });
}
function normalizeLocationHeader(location, baseUrl, encodeQuery = false) {
  if (!URL.canParse(location)) {
    return location;
  }
  const locationURL = new URL(location);
  const origin = new URL(baseUrl).origin;
  let search = locationURL.search;
  if (encodeQuery && search) {
    search = `?${stringifyQs(parseQs(search.slice(1)))}`;
  }
  const href = `${locationURL.origin}${locationURL.pathname}${search}${locationURL.hash}`;
  if (locationURL.origin === origin) {
    return href.slice(origin.length);
  }
  return href;
}

// node_modules/@opennextjs/aws/dist/core/routingHandler.js
init_util();
init_logger();

// node_modules/@opennextjs/aws/dist/utils/normalize-path.js
import path2 from "node:path";
function normalizeRepeatedSlashes(url) {
  const urlNoQuery = url.host + url.pathname;
  return `${url.protocol}//${urlNoQuery.replace(/\\/g, "/").replace(/\/\/+/g, "/")}${url.search}`;
}
function isFilePath(path3) {
  return /(?:^|\/)[^/]+\.\w+$/.test(path3);
}
function escapePathDelimiters(segment, escapeEncoded) {
  return segment.replace(new RegExp(`([/#?]${escapeEncoded ? "|%(2f|23|3f|5c)" : ""})`, "gi"), (char) => encodeURIComponent(char));
}
function decodePathParams(pathname) {
  return pathname.split("/").map((segment) => escapePathDelimiters(decodeURIComponent(segment), true)).join("/");
}
var UNRESERVED_CHAR_REGEX = /^[A-Za-z0-9\-._~]$/;
function normalizePathEncoding(pathname) {
  if (/%(?![0-9a-f]{2})/i.test(pathname)) {
    return pathname;
  }
  return pathname.replace(/%[0-9a-f]{2}/gi, (sequence) => {
    const char = String.fromCharCode(Number.parseInt(sequence.slice(1), 16));
    return UNRESERVED_CHAR_REGEX.test(char) ? char : sequence.toUpperCase();
  });
}

// node_modules/@opennextjs/aws/dist/core/routingHandler.js
init_stream();

// node_modules/@opennextjs/aws/dist/core/routing/cacheInterceptor.js
import { createHash as createHash3 } from "node:crypto";
init_stream();

// node_modules/@opennextjs/aws/dist/utils/cache.js
init_logger();
import { Buffer as Buffer3 } from "node:buffer";
import { createHash } from "node:crypto";

// node_modules/@opennextjs/aws/dist/utils/semver.js
function compareSemver(v1, operator, v2) {
  let versionDiff = 0;
  if (v1 === "latest") {
    versionDiff = 1;
  } else {
    if (/^[^\d]/.test(v1)) {
      v1 = v1.substring(1);
    }
    if (/^[^\d]/.test(v2)) {
      v2 = v2.substring(1);
    }
    const [major1, minor1 = 0, patch1 = 0] = v1.split(".").map(Number);
    const [major2, minor2 = 0, patch2 = 0] = v2.split(".").map(Number);
    if (Number.isNaN(major1) || Number.isNaN(major2)) {
      throw new Error("The major version is required.");
    }
    if (major1 !== major2) {
      versionDiff = major1 - major2;
    } else if (minor1 !== minor2) {
      versionDiff = minor1 - minor2;
    } else if (patch1 !== patch2) {
      versionDiff = patch1 - patch2;
    }
  }
  switch (operator) {
    case "=":
      return versionDiff === 0;
    case ">=":
      return versionDiff >= 0;
    case "<=":
      return versionDiff <= 0;
    case ">":
      return versionDiff > 0;
    case "<":
      return versionDiff < 0;
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }
}

// node_modules/@opennextjs/aws/dist/utils/cache.js
async function isStale(key, tags, lastModified) {
  if (!compareSemver(globalThis.nextVersion, ">=", "16.0.0")) {
    return false;
  }
  if (globalThis.openNextConfig.dangerous?.disableTagCache) {
    return false;
  }
  if (globalThis.tagCache.mode === "nextMode") {
    return tags.length === 0 ? false : await globalThis.tagCache.isStale?.(tags, lastModified) ?? false;
  }
  return await globalThis.tagCache.isStale?.(key, lastModified) ?? false;
}
async function hasBeenRevalidated(key, tags, cacheEntry) {
  if (globalThis.openNextConfig.dangerous?.disableTagCache) {
    return false;
  }
  const value = cacheEntry.value;
  if (!value) {
    return true;
  }
  if ("type" in cacheEntry && cacheEntry.type === "page") {
    return false;
  }
  const lastModified = cacheEntry.lastModified ?? Date.now();
  if (globalThis.tagCache.mode === "nextMode") {
    return tags.length === 0 ? false : await globalThis.tagCache.hasBeenRevalidated(tags, lastModified);
  }
  const _lastModified = await globalThis.tagCache.getLastModified(key, lastModified);
  return _lastModified === -1;
}
async function reportTagCacheResult(entry, result) {
  try {
    await entry.onTagCacheResult?.(result);
  } catch (e) {
    error("Failed to report the tag cache result", e);
  }
}
function getTagsFromValue(value) {
  if (!value) {
    return [];
  }
  try {
    const cacheTags = value.meta?.headers?.[CACHE_TAGS_HEADER]?.split(",") ?? [];
    return cacheTags;
  } catch (e) {
    return [];
  }
}

// node_modules/@opennextjs/aws/dist/utils/routeCacheKey.js
import { createHash as createHash2 } from "node:crypto";
var ROUTE_CACHE_DIRECTORY = "route-cache";
var DYNAMIC_ROUTE_REGEX = /\/\[[^/]+?\](?=\/|$)/;
function useRouteCacheKeys(nextVersion) {
  return compareSemver(nextVersion, ">=", "15.5.27") && compareSemver(nextVersion, "<", "16.0.0") || compareSemver(nextVersion, ">=", "16.3.8");
}
function normalizePagePath(page) {
  if (/^\/index(\/|$)/.test(page) && !DYNAMIC_ROUTE_REGEX.test(page)) {
    return `/index${page}`;
  }
  if (page === "/") {
    return "/index";
  }
  return page.startsWith("/") ? page : `/${page}`;
}
function normalizeAppPath(entry) {
  const pathname = entry.split("/").reduce((acc, segment, index, segments) => {
    if (!segment)
      return acc;
    if (segment.startsWith("(") && segment.endsWith(")"))
      return acc;
    if (segment.startsWith("@"))
      return acc;
    if ((segment === "page" || segment === "route") && index === segments.length - 1) {
      return acc;
    }
    return `${acc}/${segment}`;
  }, "");
  return pathname === "" ? "/" : pathname;
}
function compareAppPaths(a, b) {
  const aHasSlot = a.includes("/@");
  const bHasSlot = b.includes("/@");
  if (aHasSlot && !bHasSlot)
    return -1;
  if (!aHasSlot && bHasSlot)
    return 1;
  return a.localeCompare(b);
}
function selectAppPageEntry(route, appPaths) {
  let entry;
  for (const appPath of appPaths) {
    if (normalizeAppPath(appPath).replace(/%5F/g, "_") !== route)
      continue;
    if (entry === void 0 || compareAppPaths(entry, appPath) < 0) {
      entry = appPath;
    }
  }
  return entry;
}
function getRouteCacheOwner(sourceRoute, { appPaths, pagesManifest }) {
  const appEntry = selectAppPageEntry(sourceRoute, appPaths);
  if (appEntry) {
    return {
      kind: appEntry.endsWith("/route") ? "APP_ROUTE" : "APP_PAGE",
      sourceRoute: appEntry
    };
  }
  if (Object.hasOwn(pagesManifest, sourceRoute)) {
    return { kind: "PAGES", sourceRoute };
  }
  return void 0;
}
function normalizeLocalePath(pathname, locales) {
  const segment = pathname.split("/", 2)[1]?.toLowerCase();
  const locale = locales?.find((l) => l.toLowerCase() === segment);
  if (!locale) {
    return pathname;
  }
  return pathname.slice(locale.length + 1) || "/";
}
function getDynamicRouteCachePathname(pathname, locales) {
  if (normalizeLocalePath(pathname, locales) !== "/index") {
    return pathname;
  }
  return pathname.slice(0, -"/index".length) || "/";
}
function getPrerenderRouteCacheKey(pathname, manifests) {
  const { routes, dynamicRoutes } = manifests.prerenderManifest;
  const prerender = Object.hasOwn(routes, pathname) ? routes[pathname] : void 0;
  const fallback = !prerender && Object.hasOwn(dynamicRoutes, pathname) ? dynamicRoutes[pathname] : void 0;
  if (!prerender && !fallback) {
    return void 0;
  }
  const sourceRoute = prerender ? prerender.srcRoute : fallback?.fallbackSourceRoute ?? pathname;
  let owner;
  if (sourceRoute) {
    owner = getRouteCacheOwner(sourceRoute, manifests);
  } else {
    owner = getRouteCacheOwner(pathname, manifests);
    if (!owner && manifests.locales?.length) {
      const pagesOwner = getRouteCacheOwner(normalizeLocalePath(pathname, manifests.locales), manifests);
      owner = pagesOwner?.kind === "PAGES" ? pagesOwner : void 0;
    }
  }
  return owner ? getRouteCacheKey(pathname, owner) : void 0;
}
function getRouteCacheKey(pathname, owner) {
  const source = createHash2("sha256").update(owner.sourceRoute).digest("hex");
  return `/${ROUTE_CACHE_DIRECTORY}/${owner.kind}/${source}/$${normalizePagePath(pathname)}`;
}

// node_modules/@opennextjs/aws/dist/core/routing/cacheInterceptor.js
init_logger();

// node_modules/@opennextjs/aws/dist/core/routing/routeMatcher.js
var optionalLocalePrefixRegex = `^/(?:${RoutesManifest.locales.map((locale) => `${locale}/?`).join("|")})?`;
var optionalBasepathPrefixRegex = RoutesManifest.basePath ? `^${RoutesManifest.basePath}/?` : "^/";
var optionalPrefix = optionalLocalePrefixRegex.replace("^/", optionalBasepathPrefixRegex);
function routeMatcher(routeDefinitions) {
  const regexp = routeDefinitions.map((route) => ({
    page: route.page,
    regexp: new RegExp(route.regex.replace("^/", optionalPrefix))
  }));
  const appPathsSet = /* @__PURE__ */ new Set();
  const routePathsSet = /* @__PURE__ */ new Set();
  for (const [k, v] of Object.entries(AppPathRoutesManifest)) {
    if (k.endsWith("page")) {
      appPathsSet.add(v);
    } else if (k.endsWith("route")) {
      routePathsSet.add(v);
    }
  }
  return function matchRoute(path3) {
    const foundRoutes = regexp.filter((route) => route.regexp.test(path3));
    return foundRoutes.map((foundRoute) => {
      let routeType = "page";
      if (appPathsSet.has(foundRoute.page)) {
        routeType = "app";
      } else if (routePathsSet.has(foundRoute.page)) {
        routeType = "route";
      }
      return {
        route: foundRoute.page,
        type: routeType
      };
    });
  };
}
var staticRouteMatcher = routeMatcher([
  ...RoutesManifest.routes.static,
  ...getStaticAPIRoutes()
]);
var dynamicRouteMatcher = routeMatcher(RoutesManifest.routes.dynamic);
function getStaticAPIRoutes() {
  const createRouteDefinition = (route) => ({
    page: route,
    regex: `^${route}(?:/)?$`
  });
  const dynamicRoutePages = new Set(RoutesManifest.routes.dynamic.map(({ page }) => page));
  const pagesStaticAPIRoutes = Object.keys(PagesManifest).filter((route) => route.startsWith("/api/") && !dynamicRoutePages.has(route)).map(createRouteDefinition);
  const appPathsStaticAPIRoutes = Object.values(AppPathRoutesManifest).filter((route) => (route.startsWith("/api/") || route === "/api") && !dynamicRoutePages.has(route)).map(createRouteDefinition);
  return [...pagesStaticAPIRoutes, ...appPathsStaticAPIRoutes];
}

// node_modules/@opennextjs/aws/dist/core/routing/cacheInterceptor.js
var CACHE_ONE_YEAR = 60 * 60 * 24 * 365;
var CACHE_ONE_MONTH = 60 * 60 * 24 * 30;
function computeFinalRevalidate(path3, revalidate) {
  const routes = PrerenderManifest?.routes ?? {};
  const effectiveRevalidate = revalidate === void 0 && Object.hasOwn(routes, path3) ? routes[path3].initialRevalidateSeconds : revalidate;
  return effectiveRevalidate === void 0 || effectiveRevalidate === false ? CACHE_ONE_YEAR : effectiveRevalidate;
}
function getCacheTiming(path3, revalidate, lastModified) {
  const finalRevalidate = computeFinalRevalidate(path3, revalidate);
  const isSSG = finalRevalidate === CACHE_ONE_YEAR;
  const age = Math.round((Date.now() - (lastModified ?? 0)) / 1e3);
  const remainingTtl = Math.max(finalRevalidate - age, 1);
  return {
    revalidate,
    isSSG,
    remainingTtl,
    isStaleFromTime: !isSSG && remainingTtl === 1
  };
}
var VARY_HEADER = "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Next-Url";
var NEXT_SEGMENT_PREFETCH_HEADER = "next-router-segment-prefetch";
var NEXT_PRERENDER_HEADER = "x-nextjs-prerender";
var MIDDLEWARE_SET_COOKIE_HEADER = "x-middleware-set-cookie";
function getCachedResponseHeaders(headers) {
  const result = {};
  for (const [key, value] of Object.entries(headers ?? {})) {
    const lowerKey = key.toLowerCase();
    if (value === void 0 || lowerKey === MIDDLEWARE_SET_COOKIE_HEADER || lowerKey === CACHE_TAGS_HEADER) {
      continue;
    }
    result[lowerKey] = value;
  }
  return result;
}
async function computeCacheControl(timing, body, host, lastModified, isStaleFromTag, revalidationPath, revalidationKey) {
  const { revalidate, isSSG, remainingTtl, isStaleFromTime } = timing;
  const hash = (str) => createHash3("md5").update(str).digest("hex");
  const etag = `"${hash(body)}"`;
  if (revalidate === 0) {
    return {
      [CACHE_CONTROL_HEADER]: NO_STORE_CACHE_CONTROL,
      [OPEN_NEXT_CACHE_HEADER]: "ERROR",
      etag
    };
  }
  const isStale2 = isStaleFromTime || isStaleFromTag;
  if (!isSSG || isStaleFromTag) {
    const sMaxAge = isStaleFromTag ? 1 : remainingTtl;
    debug("sMaxAge", {
      remainingTtl,
      lastModified,
      revalidate,
      isStaleFromTag
    });
    if (isStale2) {
      let url = NextConfig.trailingSlash && revalidationPath !== "/" && !isFilePath(revalidationPath) ? `${revalidationPath}/` : revalidationPath;
      if (NextConfig.basePath) {
        url = `${NextConfig.basePath}${url}`;
      }
      await globalThis.queue.send({
        MessageBody: {
          host,
          url,
          eTag: etag,
          lastModified: lastModified ?? Date.now()
        },
        // The body differs per request type and per segment, so it must not be part of the id.
        MessageDeduplicationId: hash(`${revalidationKey}-${lastModified}`),
        MessageGroupId: generateMessageGroupId(revalidationKey)
      });
    }
    return {
      [CACHE_CONTROL_HEADER]: `s-maxage=${sMaxAge}, stale-while-revalidate=${CACHE_ONE_MONTH}`,
      [OPEN_NEXT_CACHE_HEADER]: isStale2 ? "STALE" : "HIT",
      etag
    };
  }
  return {
    [CACHE_CONTROL_HEADER]: `s-maxage=${CACHE_ONE_YEAR}, stale-while-revalidate=${CACHE_ONE_MONTH}`,
    [OPEN_NEXT_CACHE_HEADER]: "HIT",
    etag
  };
}
function getBodyForAppRouter(event, cachedValue) {
  if (cachedValue.type !== "app") {
    throw new Error("getBodyForAppRouter called with non-app cache value");
  }
  const segmentHeader = event.headers[NEXT_SEGMENT_PREFETCH_HEADER];
  if (typeof segmentHeader === "string" && cachedValue.segmentData) {
    if (Object.hasOwn(cachedValue.segmentData, segmentHeader)) {
      return {
        body: cachedValue.segmentData[segmentHeader],
        additionalHeaders: {
          [NEXT_PRERENDER_HEADER]: "1",
          [NEXT_POSTPONED_HEADER]: "2"
        }
      };
    }
    return void 0;
  }
  if (cachedValue.rsc === void 0) {
    return void 0;
  }
  return { body: cachedValue.rsc, additionalHeaders: {} };
}
async function generateResult(event, timing, cachedValue, lastModified, isStaleFromTag, revalidationPath, revalidationKey) {
  debug("Returning result from experimental cache");
  let body;
  let type = "application/octet-stream";
  let isDataRequest = false;
  let additionalHeaders = {};
  if (cachedValue.type === "app") {
    isDataRequest = event.headers.rsc === "1";
    if (isDataRequest) {
      const appRouterResult = getBodyForAppRouter(event, cachedValue);
      body = appRouterResult?.body;
      additionalHeaders = appRouterResult?.additionalHeaders ?? {};
    } else {
      body = cachedValue.html;
    }
    type = isDataRequest ? "text/x-component" : "text/html; charset=utf-8";
  } else if (cachedValue.type === "page") {
    isDataRequest = Boolean(event.query.__nextDataReq);
    body = isDataRequest ? JSON.stringify(cachedValue.json) : cachedValue.html;
    type = isDataRequest ? "application/json" : "text/html; charset=utf-8";
  } else {
    throw new Error("generateResult called with unsupported cache value type, only 'app' and 'page' are supported");
  }
  if (body === void 0) {
    debug("Missing body in the cache entry, falling back to the server");
    return void 0;
  }
  const cacheControl = await computeCacheControl(timing, body, event.headers.host, lastModified, isStaleFromTag, revalidationPath, revalidationKey);
  const statusCode = computeStatusCode(event.rewriteStatusCode, cachedValue.meta?.status);
  const headers = {
    ...cacheControl,
    "content-type": type,
    ...getCachedResponseHeaders(cachedValue.meta?.headers),
    vary: VARY_HEADER,
    ...additionalHeaders
  };
  fixCacheControlForError(headers, statusCode);
  return {
    type: "core",
    statusCode,
    body: toReadableStream(body, false),
    isBase64Encoded: false,
    headers
  };
}
function computeStatusCode(rewriteStatusCode, cachedStatusCode) {
  if (cachedStatusCode !== void 0 && cachedStatusCode !== 200) {
    return cachedStatusCode;
  }
  return rewriteStatusCode ?? cachedStatusCode ?? 200;
}
var routeCacheManifests;
function getRouteCacheManifests() {
  routeCacheManifests ??= {
    prerenderManifest: {
      routes: PrerenderManifest?.routes ?? {},
      dynamicRoutes: PrerenderManifest?.dynamicRoutes ?? {}
    },
    appPaths: Object.keys(AppPathsManifest ?? {}),
    pagesManifest: PagesManifest ?? {},
    locales: NextConfig.i18n?.locales
  };
  return routeCacheManifests;
}
function getCacheKey(event, localizedPath, resolvedRoutes) {
  if (!useRouteCacheKeys(globalThis.nextVersion)) {
    const isISR = Object.keys(PrerenderManifest?.routes ?? {}).includes(localizedPath) || Object.values(PrerenderManifest?.dynamicRoutes ?? {}).some((dr) => new RegExp(dr.routeRegex).test(localizedPath));
    if (!isISR)
      return void 0;
    return localizedPath === "/" ? "/index" : localizedPath;
  }
  const manifests = getRouteCacheManifests();
  if (Object.hasOwn(manifests.prerenderManifest.routes, localizedPath)) {
    const manifestKey = getPrerenderRouteCacheKey(localizedPath, manifests);
    const selectedRoute = resolvedRoutes?.[0];
    if (resolvedRoutes && !selectedRoute)
      return void 0;
    if (!selectedRoute)
      return manifestKey;
    const selectedOwner = getRouteCacheOwner(selectedRoute.route, manifests);
    if (!selectedOwner)
      return void 0;
    const selectedKey = getRouteCacheKey(localizedPath, selectedOwner);
    return selectedKey === manifestKey ? manifestKey : void 0;
  }
  const dynamicRoute = resolvedRoutes ? resolvedRoutes[0] : dynamicRouteMatcher(event.rawPath)[0];
  const dynamicPrerender = dynamicRoute ? manifests.prerenderManifest.dynamicRoutes[dynamicRoute.route] : void 0;
  if (!dynamicRoute || !dynamicPrerender || dynamicPrerender.fallback !== null) {
    return void 0;
  }
  const owner = getRouteCacheOwner(dynamicRoute.route, manifests);
  return owner ? getRouteCacheKey(getDynamicRouteCachePathname(localizedPath, manifests.locales), owner) : void 0;
}
async function cacheInterceptor(event, resolvedRoutes) {
  if (Boolean(event.headers["next-action"]) || Boolean(event.headers[PRERENDER_REVALIDATE_HEADER]))
    return event;
  if (event.method !== "GET" && event.method !== "HEAD")
    return event;
  if (hasPreviewModeCookie(event.headers.cookie)) {
    debug("Preview mode detected, passing through to handler");
    return event;
  }
  const pathWithoutBasePath = removeBasePath(event.rawPath);
  let localizedPath = localizePathname(event, pathWithoutBasePath);
  localizedPath = localizedPath.replace(/\/$/, "");
  const revalidationPath = localizedPath || "/";
  try {
    localizedPath = decodePathParams(localizedPath) || "/";
  } catch {
    return event;
  }
  debug("Checking cache for", localizedPath, PrerenderManifest);
  const cacheKey = getCacheKey(event, localizedPath, resolvedRoutes);
  debug("cacheKey", cacheKey);
  if (cacheKey) {
    try {
      const cachedData = await globalThis.incrementalCache.get(cacheKey);
      debug("cached data in interceptor", cachedData);
      if (!cachedData?.value) {
        return event;
      }
      const { lastModified } = cachedData;
      const tags = getTagsFromValue(cachedData.value);
      const isRevalidated = !cachedData.shouldBypassTagCache && (cachedData.value.type === "app" || cachedData.value.type === "route") && await hasBeenRevalidated(cacheKey, tags, cachedData);
      const isStaleFromTag = !isRevalidated && !cachedData.shouldBypassTagCache && await isStale(cacheKey, tags, lastModified ?? Date.now());
      const timing = getCacheTiming(localizedPath, cachedData.value.revalidate, lastModified);
      await reportTagCacheResult(cachedData, {
        hasBeenRevalidated: isRevalidated,
        isStaleFromTag,
        isStaleFromTime: timing.isStaleFromTime
      });
      if (isRevalidated) {
        return event;
      }
      const host = event.headers.host;
      switch (cachedData?.value?.type) {
        case "app":
        case "page": {
          const result = await generateResult(event, timing, cachedData.value, lastModified, isStaleFromTag, revalidationPath, cacheKey);
          return result ?? event;
        }
        case "redirect": {
          const cacheControl = await computeCacheControl(timing, "", host, lastModified, isStaleFromTag, revalidationPath, cacheKey);
          const storedHeaders = getCachedResponseHeaders(cachedData.value.meta?.headers);
          return {
            type: "core",
            statusCode: cachedData.value.meta?.status ?? 307,
            body: emptyReadableStream(),
            headers: {
              ...storedHeaders,
              ...cacheControl,
              [CACHE_CONTROL_HEADER]: resolveCacheControl(storedHeaders[CACHE_CONTROL_HEADER], cacheControl[CACHE_CONTROL_HEADER])
            },
            isBase64Encoded: false
          };
        }
        case "route": {
          const cacheControl = await computeCacheControl(timing, cachedData.value.body, host, lastModified, isStaleFromTag, revalidationPath, cacheKey);
          const isBinary = isBinaryContentType(String(cachedData.value.meta?.headers?.["content-type"]));
          const statusCode = computeStatusCode(event.rewriteStatusCode, cachedData.value.meta?.status);
          const headers = {
            ...cacheControl,
            ...getCachedResponseHeaders(cachedData.value.meta?.headers),
            vary: VARY_HEADER
          };
          fixCacheControlForError(headers, statusCode);
          return {
            type: "core",
            statusCode,
            body: toReadableStream(cachedData.value.body, isBinary),
            headers,
            isBase64Encoded: isBinary
          };
        }
        default:
          return event;
      }
    } catch (e) {
      debug("Error while fetching cache", e);
      return event;
    }
  }
  return event;
}

// node_modules/path-to-regexp/dist.es2015/index.js
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
function parse2(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path3 = "";
  var tryConsume = function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  };
  var mustConsume = function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  };
  var consumeText = function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  };
  var isSafe = function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  };
  var safePattern = function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  };
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path3 += prefix;
        prefix = "";
      }
      if (path3) {
        result.push(path3);
        path3 = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path3 += value;
      continue;
    }
    if (path3) {
      result.push(path3);
      path3 = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
function compile(str, options) {
  return tokensToFunction(parse2(str, options), options);
}
function tokensToFunction(tokens, options) {
  if (options === void 0) {
    options = {};
  }
  var reFlags = flags(options);
  var _a = options.encode, encode = _a === void 0 ? function(x) {
    return x;
  } : _a, _b = options.validate, validate = _b === void 0 ? true : _b;
  var matches = tokens.map(function(token) {
    if (typeof token === "object") {
      return new RegExp("^(?:".concat(token.pattern, ")$"), reFlags);
    }
  });
  return function(data) {
    var path3 = "";
    for (var i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      if (typeof token === "string") {
        path3 += token;
        continue;
      }
      var value = data ? data[token.name] : void 0;
      var optional = token.modifier === "?" || token.modifier === "*";
      var repeat = token.modifier === "*" || token.modifier === "+";
      if (Array.isArray(value)) {
        if (!repeat) {
          throw new TypeError('Expected "'.concat(token.name, '" to not repeat, but got an array'));
        }
        if (value.length === 0) {
          if (optional)
            continue;
          throw new TypeError('Expected "'.concat(token.name, '" to not be empty'));
        }
        for (var j = 0; j < value.length; j++) {
          var segment = encode(value[j], token);
          if (validate && !matches[i].test(segment)) {
            throw new TypeError('Expected all "'.concat(token.name, '" to match "').concat(token.pattern, '", but got "').concat(segment, '"'));
          }
          path3 += token.prefix + segment + token.suffix;
        }
        continue;
      }
      if (typeof value === "string" || typeof value === "number") {
        var segment = encode(String(value), token);
        if (validate && !matches[i].test(segment)) {
          throw new TypeError('Expected "'.concat(token.name, '" to match "').concat(token.pattern, '", but got "').concat(segment, '"'));
        }
        path3 += token.prefix + segment + token.suffix;
        continue;
      }
      if (optional)
        continue;
      var typeOfMessage = repeat ? "an array" : "a string";
      throw new TypeError('Expected "'.concat(token.name, '" to be ').concat(typeOfMessage));
    }
    return path3;
  };
}
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path3 = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    };
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path: path3, index, params };
  };
}
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
function regexpToRegexp(path3, keys) {
  if (!keys)
    return path3;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path3.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path3.source);
  }
  return path3;
}
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path3) {
    return pathToRegexp(path3, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
function stringToRegexp(path3, keys, options) {
  return tokensToRegexp(parse2(path3, options), keys, options);
}
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
function pathToRegexp(path3, keys, options) {
  if (path3 instanceof RegExp)
    return regexpToRegexp(path3, keys);
  if (Array.isArray(path3))
    return arrayToRegexp(path3, keys, options);
  return stringToRegexp(path3, keys, options);
}

// node_modules/@opennextjs/aws/dist/utils/forwardedAction.js
var FORWARDED_ACTION_PLACEHOLDER = "_forwarded-action";

// node_modules/@opennextjs/aws/dist/core/routing/matcher.js
init_stream();
init_logger();
var compiledRegExps = /* @__PURE__ */ new Map();
function getCompiledRegExp(pattern, flags2 = "") {
  const key = `/${pattern}/${flags2}`;
  let regExp = compiledRegExps.get(key);
  if (!regExp) {
    regExp = new RegExp(pattern, flags2);
    compiledRegExps.set(key, regExp);
  }
  regExp.lastIndex = 0;
  return regExp;
}
function getCustomRouteFlags() {
  return RoutesManifest.caseSensitive ? "" : "i";
}
function matchHasValue(value, pattern) {
  if (!value)
    return false;
  if (!pattern)
    return true;
  const candidate = Array.isArray(value) ? value.at(-1) : value;
  return candidate !== void 0 && getCompiledRegExp(`^${pattern}$`).test(candidate);
}
function getHostname(headers) {
  return headers.host?.split(":", 1)[0].toLowerCase();
}
function getSafeParamName(name) {
  return name.replaceAll(/[^a-zA-Z]/g, "");
}
var routeHasMatcher = (headers, cookies, query) => (redirect) => {
  switch (redirect.type) {
    case "header":
      return matchHasValue(headers[redirect.key.toLowerCase()], redirect.value);
    case "cookie":
      return matchHasValue(cookies[redirect.key], redirect.value);
    case "query":
      return matchHasValue(query[redirect.key], redirect.value);
    case "host":
      return matchHasValue(getHostname(headers), redirect.value);
    default:
      return false;
  }
};
function checkHas(matcher, has, inverted = false) {
  return has ? has.reduce((acc, cur) => {
    if (acc === false)
      return false;
    return inverted ? !matcher(cur) : matcher(cur);
  }, true) : true;
}
var getParamsFromSource = (source) => (value) => {
  debug("value", value);
  const _match = source(value);
  return _match ? _match.params : {};
};
var computeParamHas = (headers, cookies, query) => (has) => {
  if (!has.value) {
    let key;
    let value;
    switch (has.type) {
      case "header":
        key = has.key.toLowerCase();
        value = headers[key];
        break;
      case "cookie":
        key = has.key;
        value = cookies[key];
        break;
      case "query":
        key = has.key;
        value = query[key];
        break;
      case "host":
        return {};
    }
    return value ? { [getSafeParamName(key)]: value } : {};
  }
  const matcher = getCompiledRegExp(`^${has.value}$`);
  const fromSource = (value, implicitKey) => {
    const matches = value.match(matcher);
    if (matches?.groups)
      return matches.groups;
    return implicitKey && matches?.[0] ? { [implicitKey]: matches[0] } : {};
  };
  switch (has.type) {
    case "header":
      return fromSource(headers[has.key.toLowerCase()] ?? "");
    case "cookie":
      return fromSource(cookies[has.key] ?? "");
    case "query":
      return fromSource(Array.isArray(query[has.key]) ? query[has.key].at(-1) ?? "" : query[has.key] ?? "");
    case "host":
      return fromSource(getHostname(headers) ?? "", "host");
  }
};
function compileNonPath(value, params) {
  if (!value.includes(":"))
    return value;
  let compiledValue = value;
  for (const key of Object.keys(params)) {
    if (!compiledValue.includes(`:${key}`))
      continue;
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    compiledValue = compiledValue.replace(getCompiledRegExp(`:${escapedKey}\\*`, "g"), `:${key}--ESCAPED_PARAM_ASTERISKS`).replace(getCompiledRegExp(`:${escapedKey}\\?`, "g"), `:${key}--ESCAPED_PARAM_QUESTION`).replace(getCompiledRegExp(`:${escapedKey}\\+`, "g"), `:${key}--ESCAPED_PARAM_PLUS`).replace(getCompiledRegExp(`:${escapedKey}(?!\\w)`, "g"), `--ESCAPED_PARAM_COLON${key}`);
  }
  compiledValue = compiledValue.replace(/(:|\*|\?|\+|\(|\)|\{|\})/g, "\\$1").replaceAll("--ESCAPED_PARAM_PLUS", "+").replaceAll("--ESCAPED_PARAM_COLON", ":").replaceAll("--ESCAPED_PARAM_QUESTION", "?").replaceAll("--ESCAPED_PARAM_ASTERISKS", "*");
  return compile(`/${compiledValue}`, { validate: false })(params).slice(1);
}
function compileQueryString(queryString, params) {
  return queryString.split("&").map((part) => {
    const separator = part.indexOf("=");
    if (separator === -1)
      return part;
    const key = part.slice(0, separator + 1);
    return `${key}${compileNonPath(part.slice(separator + 1), params)}`;
  }).join("&");
}
function getNextConfigHeaders(event, configHeaders) {
  if (!configHeaders) {
    return {};
  }
  const matcher = routeHasMatcher(event.headers, event.cookies, event.query);
  const computeHas = computeParamHas(event.headers, event.cookies, event.query);
  const requestHeaders = {};
  const localizedRawPath = localizePath(event);
  for (const { headers, has, missing, regex, source, locale } of configHeaders) {
    const path3 = locale === false ? event.rawPath : localizedRawPath;
    if (getCompiledRegExp(regex, getCustomRouteFlags()).test(path3) && checkHas(matcher, has) && checkHas(matcher, missing, true)) {
      const fromSource = match(source);
      const _match = fromSource(path3);
      const params = {
        ..._match ? _match.params : {},
        ...has?.reduce((acc, cur) => {
          return Object.assign(acc, computeHas(cur));
        }, {})
      };
      const hasParams = Object.keys(params).length > 0;
      headers.forEach((h) => {
        try {
          const key = hasParams ? compileNonPath(h.key, params) : h.key;
          const value = hasParams ? compileNonPath(h.value, params) : h.value;
          requestHeaders[key.toLowerCase()] = value;
        } catch {
          debug(`Error matching header ${h.key} with value ${h.value}`);
          requestHeaders[h.key.toLowerCase()] = h.value;
        }
      });
    }
  }
  return requestHeaders;
}
function handleRewrites(event, rewrites, appendParamsToQuery = true, flags2 = "") {
  const { rawPath, headers, query, cookies, url } = event;
  const localizedRawPath = localizePath(event);
  const matcher = routeHasMatcher(headers, cookies, query);
  const computeHas = computeParamHas(headers, cookies, query);
  const rewrite = rewrites.find((route) => {
    const path3 = route.locale === false ? rawPath : localizedRawPath;
    return getCompiledRegExp(route.regex, flags2).test(path3) && checkHas(matcher, route.has) && checkHas(matcher, route.missing, true);
  });
  let finalQuery = query;
  let rewrittenUrl = url;
  const isExternalRewrite = isExternal(rewrite?.destination);
  debug("isExternalRewrite", isExternalRewrite);
  if (rewrite) {
    const { pathname, protocol, hostname, queryString, hash } = getUrlParts(rewrite.destination, isExternalRewrite);
    const pathToUse = rewrite.locale === false ? rawPath : localizedRawPath;
    debug("urlParts", { pathname, protocol, hostname, queryString, hash });
    const compileOptions = { validate: false };
    const toDestinationPath = compile(escapeRegex(pathname, { isPath: true }), compileOptions);
    const toDestinationHost = compile(escapeRegex(hostname).replace(/:(\d+)$/, "\\:$1"), { ...compileOptions, encode: encodeURIComponent });
    const params = {
      // params for the source
      ...getParamsFromSource(match(escapeRegex(rewrite.source, { isPath: true })))(pathToUse),
      // params for the has
      ...rewrite.has?.reduce((acc, cur) => {
        return Object.assign(acc, computeHas(cur));
      }, {})
    };
    const isUsingParams = Object.keys(params).length > 0;
    const queryParams = Object.fromEntries(Object.entries(params).filter(([key]) => key !== "nextInternalLocale"));
    const destinationParams = [
      ...parse2(escapeRegex(`${pathname}${hash}`, { isPath: true })),
      ...hostname ? parse2(escapeRegex(hostname).replace(/:(\d+)$/, "\\:$1")) : []
    ].flatMap((token) => typeof token === "string" ? [] : [String(token.name)]);
    let rewrittenQuery = queryString;
    let rewrittenHost = hostname;
    let rewrittenHash = hash;
    let rewrittenPath = unescapeRegex(toDestinationPath(params));
    if (pathname.startsWith("/") && !rewrittenPath.startsWith("/")) {
      rewrittenPath = `/${rewrittenPath}`;
    }
    if (isUsingParams) {
      rewrittenHost = unescapeRegex(toDestinationHost(params));
      rewrittenQuery = compileQueryString(queryString, params);
      rewrittenHash = compileNonPath(hash, params);
    }
    if (NextConfig.i18n && !isExternalRewrite) {
      const basePath = NextConfig.basePath ?? "";
      const pathPrefix = basePath && rewrittenPath.startsWith(`${basePath}/`) ? basePath : "";
      const pathname2 = rewrittenPath.slice(pathPrefix.length);
      const localeEnd = pathname2.indexOf("/", 1);
      if (localeEnd !== -1 && pathname2.startsWith("/api/", localeEnd) && isLocalizedPath(pathname2)) {
        rewrittenPath = `${pathPrefix}${pathname2.slice(localeEnd)}`;
      }
    }
    rewrittenUrl = isExternalRewrite ? `${protocol}//${rewrittenHost}${rewrittenPath}` : new URL(rewrittenPath, event.url).href;
    const destinationQuery = convertFromQueryString(rewrittenQuery);
    finalQuery = {
      ...query,
      ...!appendParamsToQuery || Object.keys(queryParams).some((key) => destinationParams.includes(key)) ? {} : queryParams,
      ...destinationQuery
    };
    rewrittenUrl += convertToQueryString(finalQuery);
    rewrittenUrl += rewrittenHash;
    debug("rewrittenUrl", { rewrittenUrl, finalQuery, isUsingParams });
  }
  return {
    internalEvent: {
      ...event,
      query: finalQuery,
      rawPath: new URL(rewrittenUrl).pathname,
      url: rewrittenUrl
    },
    __rewrite: rewrite,
    isExternalRewrite
  };
}
async function handleAllRewrites(event, rewrites, shouldStop) {
  let result = {
    internalEvent: event,
    __rewrite: void 0,
    isExternalRewrite: false
  };
  for (const rewrite of rewrites) {
    const rewriteResult = handleRewrites(result.internalEvent, [rewrite]);
    if (!rewriteResult.__rewrite)
      continue;
    result = rewriteResult;
    if (result.isExternalRewrite)
      break;
    if (shouldStop && await shouldStop(result.internalEvent))
      break;
  }
  return result;
}
function handleRepeatedSlashRedirect(event) {
  if (event.rawPath.match(/(\\|\/\/)/)) {
    return {
      type: event.type,
      statusCode: 308,
      headers: {
        Location: normalizeRepeatedSlashes(new URL(event.url))
      },
      body: emptyReadableStream(),
      isBase64Encoded: false
    };
  }
  return false;
}
function handleTrailingSlashRedirect(event) {
  const url = new URL(event.rawPath, "http://localhost");
  if (
    // Someone is trying to redirect to a different origin, let's not do that
    url.host !== "localhost" || NextConfig.skipTrailingSlashRedirect
  ) {
    return false;
  }
  const emptyBody = emptyReadableStream();
  if (NextConfig.trailingSlash && !event.rawPath.endsWith("/") && !isFilePath(event.rawPath)) {
    const headersLocation = event.url.split("?");
    return {
      type: event.type,
      statusCode: 308,
      headers: {
        Location: `${headersLocation[0]}/${headersLocation[1] ? `?${headersLocation[1]}` : ""}`
      },
      body: emptyBody,
      isBase64Encoded: false
    };
  }
  if (event.rawPath.endsWith("/") && event.rawPath !== "/" && (!NextConfig.trailingSlash || isFilePath(event.rawPath.slice(0, -1)))) {
    const queryIndex = event.url.indexOf("?");
    const pathname = queryIndex === -1 ? event.url : event.url.slice(0, queryIndex);
    const search = queryIndex === -1 ? "" : event.url.slice(queryIndex + 1);
    let query = search;
    if (event.headers["x-nextjs-data"] === "1") {
      query = query.split("&").filter((param) => param !== "__nextDataReq=1").join("&");
    }
    return {
      type: event.type,
      statusCode: 308,
      headers: {
        Location: `${pathname.replace(/\/$/, "")}${query ? `?${query}` : ""}`
      },
      body: emptyBody,
      isBase64Encoded: false
    };
  }
  return false;
}
function handleRedirects(event, redirects) {
  const repeatedSlashRedirect = handleRepeatedSlashRedirect(event);
  if (repeatedSlashRedirect)
    return repeatedSlashRedirect;
  const trailingSlashRedirect = handleTrailingSlashRedirect(event);
  if (trailingSlashRedirect)
    return trailingSlashRedirect;
  const localeRedirect = handleLocaleRedirect(event);
  if (localeRedirect)
    return localeRedirect;
  const { internalEvent, __rewrite } = handleRewrites(event, redirects.filter((r) => !r.internal), false, getCustomRouteFlags());
  if (__rewrite && !__rewrite.internal) {
    return {
      type: event.type,
      statusCode: __rewrite.statusCode ?? 308,
      headers: {
        Location: internalEvent.url
      },
      body: emptyReadableStream(),
      isBase64Encoded: false
    };
  }
}
function fixDataPage(internalEvent, buildId) {
  const { rawPath, query } = internalEvent;
  const basePath = NextConfig.basePath ?? "";
  const dataPrefix = `${basePath}/_next/data/`;
  if (!rawPath.startsWith("/_next/data/") && !rawPath.startsWith(dataPrefix)) {
    return internalEvent;
  }
  const dataPattern = `${dataPrefix}${buildId}/`;
  const pagePath = rawPath.slice(dataPattern.length - 1);
  const pagePathWithoutLocale = isLocalizedPath(pagePath) ? pagePath.replace(/^\/[^/]+/, "") : pagePath;
  if (!rawPath.startsWith(dataPattern) || /^\/_next\//i.test(pagePathWithoutLocale)) {
    return {
      type: internalEvent.type,
      statusCode: 404,
      body: toReadableStream("{}"),
      headers: {
        "Content-Type": "application/json"
      },
      isBase64Encoded: false
    };
  }
  if (pagePath.endsWith(".json")) {
    const page = pagePath.slice(0, -".json".length);
    let newPath = page === "/index" ? basePath || "/" : `${basePath}${page}`;
    if (NextConfig.trailingSlash && !newPath.endsWith("/") && !isFilePath(newPath)) {
      newPath += "/";
    }
    query.__nextDataReq = "1";
    return {
      ...internalEvent,
      rawPath: newPath,
      query,
      headers: {
        ...internalEvent.headers,
        "x-nextjs-data": "1"
      },
      // Concatenate with the origin rather than resolving `newPath` as a relative URL
      // so that the path can never change the origin (e.g. `//evil.com/x`)
      url: new URL(`${new URL(internalEvent.url).origin}${newPath}${convertToQueryString(query)}`).href
    };
  }
  return internalEvent;
}
function isForwardedServerAction({ method, headers }, path3, routeRegex) {
  if (method !== "POST" || headers["next-action"] === void 0 || !headers["x-action-forwarded"]) {
    return false;
  }
  const params = getCompiledRegExp(routeRegex).exec(path3)?.slice(1);
  return params?.every((param) => param?.split("/").every((segment) => segment === FORWARDED_ACTION_PLACEHOLDER)) ?? false;
}
function handleFallbackFalse(internalEvent, prerenderManifest) {
  const basePath = NextConfig.basePath ?? "";
  const path3 = removeBasePath(internalEvent.rawPath);
  if (basePath && path3 === internalEvent.rawPath) {
    return {
      event: internalEvent,
      isISR: false
    };
  }
  const { dynamicRoutes = {}, routes = {} } = prerenderManifest ?? {};
  const prerenderedFallbackRoutes = Object.entries(dynamicRoutes).filter(([, { fallback }]) => fallback === false);
  const locales = NextConfig.i18n?.locales;
  const routesAlreadyHaveLocale = locales?.includes(path3.split("/")[1]) || // If we don't use locales, we don't need to add the default locale
  locales === void 0;
  let localizedPath = routesAlreadyHaveLocale ? path3 : `/${NextConfig.i18n?.defaultLocale}${path3}`;
  if (localizedPath !== "/" && localizedPath.endsWith("/")) {
    localizedPath = localizedPath.slice(0, -1);
  }
  const unlocalizedPath = locales ? localizedPath.replace(/^\/[^/]+/, "") || "/" : localizedPath;
  const routeFallback = prerenderedFallbackRoutes.some(([, { routeRegex }]) => getCompiledRegExp(routeRegex).test(unlocalizedPath));
  const matchedStaticRoute = staticRouteMatcher(`${basePath}${localizedPath}`);
  const prerenderedFallbackRoutesName = prerenderedFallbackRoutes.map(([name]) => name);
  const matchedRoutes = dynamicRouteMatcher(`${basePath}${localizedPath}`);
  const matchedDynamicRoute = matchedRoutes.filter(({ route }) => !prerenderedFallbackRoutesName.includes(route));
  const [routedTo] = matchedRoutes;
  const isForwardedAction = routedTo?.type === "app" && prerenderedFallbackRoutesName.includes(routedTo.route) && isForwardedServerAction(internalEvent, path3, dynamicRoutes[routedTo.route].routeRegex);
  let isPregenerated = false;
  try {
    const key = routedTo?.type === "app" ? unlocalizedPath : localizedPath;
    isPregenerated = Object.hasOwn(routes, decodePathParams(key));
  } catch {
  }
  if (routeFallback && !isPregenerated && matchedStaticRoute.length === 0 && matchedDynamicRoute.length === 0 && !isForwardedAction) {
    return {
      event: {
        ...internalEvent,
        rawPath: "/404",
        url: constructNextUrl(internalEvent.url, "/404"),
        headers: {
          ...internalEvent.headers,
          "x-invoke-status": "404"
        }
      },
      isISR: false
    };
  }
  return {
    event: internalEvent,
    isISR: !isForwardedAction && (routeFallback || isPregenerated)
  };
}

// node_modules/@opennextjs/aws/dist/core/routing/middleware.js
init_util();
init_stream();
init_utils();
var middlewareManifest = MiddlewareManifest;
var functionsConfigManifest = FunctionsConfigManifest;
var middleMatch = getMiddlewareMatch(middlewareManifest, functionsConfigManifest);
var REDIRECTS = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
var MIDDLEWARE_SET_COOKIE_HEADER2 = "x-middleware-set-cookie";
function defaultMiddlewareLoader() {
  return Promise.resolve().then(() => (init_edgeFunctionHandler(), edgeFunctionHandler_exports));
}
async function handleMiddleware(internalEvent, initialSearch, middlewareLoader = defaultMiddlewareLoader) {
  const headers = internalEvent.headers;
  if (isISRRevalidationRequest(headers))
    return internalEvent;
  const normalizedPath = localizePath(internalEvent);
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(normalizedPath);
  } catch {
  }
  const hasMatch = middleMatch.some((r) => r.test(normalizedPath) || decodedPath !== void 0 && r.test(decodedPath));
  if (!hasMatch)
    return internalEvent;
  const initialUrl = new URL(normalizedPath, internalEvent.url);
  initialUrl.search = initialSearch;
  const url = initialUrl.href;
  const middleware = await middlewareLoader();
  const result = await middleware.default({
    // `geo` is pre Next 15.
    geo: {
      // The city name is percent-encoded.
      // See https://github.com/vercel/vercel/blob/4cb6143/packages/functions/src/headers.ts#L94C19-L94C37
      city: decodeURIComponent(headers["x-open-next-city"]),
      country: headers["x-open-next-country"],
      region: headers["x-open-next-region"],
      latitude: headers["x-open-next-latitude"],
      longitude: headers["x-open-next-longitude"]
    },
    headers,
    method: internalEvent.method || "GET",
    nextConfig: {
      basePath: NextConfig.basePath,
      i18n: NextConfig.i18n,
      trailingSlash: NextConfig.trailingSlash
    },
    url,
    body: convertBodyToReadableStream(internalEvent.method, internalEvent.body)
  });
  const statusCode = result.status;
  const responseHeaders = result.headers;
  const reqHeaders = {};
  const resHeaders = {};
  let middlewareSetCookie;
  const filteredHeaders = [
    "x-middleware-override-headers",
    "x-middleware-next",
    "x-middleware-rewrite",
    "x-middleware-redirect",
    "x-middleware-refresh",
    // We need to drop `content-encoding` because it will be decoded
    "content-encoding"
  ];
  const xMiddlewareKey = "x-middleware-request-";
  responseHeaders.forEach((value, key) => {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey.startsWith(xMiddlewareKey)) {
      const k = normalizedKey.substring(xMiddlewareKey.length);
      reqHeaders[k] = value;
    } else {
      if (filteredHeaders.includes(normalizedKey))
        return;
      if (normalizedKey === MIDDLEWARE_SET_COOKIE_HEADER2) {
        middlewareSetCookie = value;
        return;
      }
      if (normalizedKey === "set-cookie")
        return;
      if (REDIRECTS.has(statusCode) && normalizedKey === "location") {
        resHeaders[normalizedKey] = normalizeLocationHeader(value, internalEvent.url);
      } else {
        resHeaders[normalizedKey] = value;
      }
    }
  });
  const setCookies = responseHeaders.getSetCookie().flatMap((maybeCompoundCookie) => parseSetCookieHeader(maybeCompoundCookie));
  if (setCookies.length > 0) {
    resHeaders["set-cookie"] = setCookies;
  }
  const overrideHeaders = responseHeaders.get("x-middleware-override-headers");
  const overriddenHeaders = overrideHeaders === null ? void 0 : new Set(overrideHeaders.split(",").map((key) => key.trim().toLowerCase()));
  const newHeaders = Object.fromEntries([...Object.entries(internalEvent.headers), ...Object.entries(reqHeaders)].map(([key, value]) => [key.toLowerCase(), value]).filter(([key]) => !overriddenHeaders || overriddenHeaders.has(key)));
  if (middlewareSetCookie !== void 0) {
    newHeaders[MIDDLEWARE_SET_COOKIE_HEADER2] = middlewareSetCookie;
  }
  const rewriteUrl = responseHeaders.get("x-middleware-rewrite");
  let isExternalRewrite = false;
  let middlewareQuery = internalEvent.query;
  let newUrl = internalEvent.url;
  if (rewriteUrl) {
    newUrl = rewriteUrl;
    if (isExternal(newUrl, internalEvent.headers.host)) {
      isExternalRewrite = true;
    } else {
      const rewriteUrlObject = new URL(rewriteUrl);
      middlewareQuery = getQueryFromSearchParams(rewriteUrlObject.searchParams);
      if ("__nextDataReq" in internalEvent.query) {
        middlewareQuery.__nextDataReq = internalEvent.query.__nextDataReq;
      }
    }
  }
  const isRedirect = !isExternalRewrite && REDIRECTS.has(statusCode) && Boolean(responseHeaders.get("location"));
  if (isRedirect || !rewriteUrl && !responseHeaders.get("x-middleware-next")) {
    const body = result.body ?? emptyReadableStream();
    return {
      type: internalEvent.type,
      statusCode,
      headers: resHeaders,
      body,
      isBase64Encoded: false
    };
  }
  return {
    responseHeaders: resHeaders,
    url: newUrl,
    rawPath: new URL(newUrl).pathname,
    type: internalEvent.type,
    headers: newHeaders,
    body: internalEvent.body,
    method: internalEvent.method,
    query: middlewareQuery,
    cookies: internalEvent.cookies,
    remoteAddress: internalEvent.remoteAddress,
    isExternalRewrite,
    rewriteStatusCode: !isExternalRewrite && statusCode !== 200 ? statusCode : void 0
  };
}

// node_modules/@opennextjs/aws/dist/core/routing/routeParamPlaceholder.js
var PLACEHOLDER_REGEX = /\[\[\.\.\.[^\]]+\]\]|\[(?:\.\.\.)?[^\]]+\]/g;
var OPENING_BRACKET_REGEX = /\[|%5b/i;
function hasRouteParamPlaceholder(pathname) {
  if (!OPENING_BRACKET_REGEX.test(pathname)) {
    return false;
  }
  const placeholders = new Set(dynamicRouteMatcher(pathname).filter(({ type }) => type === "app").flatMap(({ route }) => route.match(PLACEHOLDER_REGEX) ?? []));
  return placeholders.size > 0 && pathname.split("/").some((segment) => placeholders.has(safeDecode(segment)));
}
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

// node_modules/@opennextjs/aws/dist/core/routingHandler.js
var MIDDLEWARE_HEADER_PREFIX = "x-middleware-response-";
var MIDDLEWARE_HEADER_PREFIX_LEN = MIDDLEWARE_HEADER_PREFIX.length;
var INTERNAL_HEADER_PREFIX = "x-opennext-";
var NEXT_CONFIG_HEADER_PREFIX = `${INTERNAL_HEADER_PREFIX}next-config-response-`;
var NEXT_CONFIG_HEADER_PREFIX_LEN = NEXT_CONFIG_HEADER_PREFIX.length;
var INTERNAL_HEADER_INITIAL_URL = `${INTERNAL_HEADER_PREFIX}initial-url`;
var INTERNAL_HEADER_LOCALE = `${INTERNAL_HEADER_PREFIX}locale`;
var INTERNAL_HEADER_RESOLVED_ROUTES = `${INTERNAL_HEADER_PREFIX}resolved-routes`;
var INTERNAL_HEADER_REWRITE_STATUS_CODE = `${INTERNAL_HEADER_PREFIX}rewrite-status-code`;
var INTERNAL_EVENT_REQUEST_ID = `${INTERNAL_HEADER_PREFIX}request-id`;
var geoHeaderToNextHeader = {
  "x-open-next-city": "x-vercel-ip-city",
  "x-open-next-country": "x-vercel-ip-country",
  "x-open-next-region": "x-vercel-ip-country-region",
  "x-open-next-latitude": "x-vercel-ip-latitude",
  "x-open-next-longitude": "x-vercel-ip-longitude"
};
var NEXT_INTERNAL_HEADERS = [
  "x-middleware-rewrite",
  "x-middleware-redirect",
  "x-middleware-set-cookie",
  "x-middleware-skip",
  "x-middleware-override-headers",
  "x-middleware-next",
  "x-now-route-matches",
  "x-matched-path",
  "x-nextjs-data",
  "x-next-resume-state-length",
  "next-resume"
];
function applyResponseHeaders(eventOrResult, nextConfigHeaders, middlewareHeaders, mergeHeadersPriority = "middleware") {
  const isResult = isInternalResult(eventOrResult);
  const headers = eventOrResult.headers;
  const handlerPriority = isResult && mergeHeadersPriority === "handler";
  const handlerKeys = new Set(handlerPriority ? Object.keys(headers) : []);
  const addHeaders = (source, keyPrefix) => {
    for (const [key, value] of Object.entries(source)) {
      if (!value || isResult && key === "set-cookie" || handlerKeys.has(key)) {
        continue;
      }
      headers[keyPrefix + key] = Array.isArray(value) ? value.join(",") : value;
    }
  };
  addHeaders(middlewareHeaders, isResult ? "" : MIDDLEWARE_HEADER_PREFIX);
  addHeaders(nextConfigHeaders, isResult ? "" : NEXT_CONFIG_HEADER_PREFIX);
  if (isResult) {
    const routingCookies = parseSetCookieHeader(nextConfigHeaders["set-cookie"] || middlewareHeaders["set-cookie"]);
    if (routingCookies.length > 0) {
      const resultCookies = parseSetCookieHeader(headers["set-cookie"]);
      headers["set-cookie"] = handlerPriority ? [...routingCookies, ...resultCookies] : [...resultCookies, ...routingCookies];
    }
  }
}
function splitRoutingHeaders(eventHeaders) {
  const requestHeaders = {};
  const middlewareHeaders = {};
  const nextConfigHeaders = {};
  for (const [key, value] of Object.entries(eventHeaders)) {
    if (key.startsWith(MIDDLEWARE_HEADER_PREFIX)) {
      middlewareHeaders[key.slice(MIDDLEWARE_HEADER_PREFIX_LEN)] = value;
    } else if (key.startsWith(NEXT_CONFIG_HEADER_PREFIX)) {
      nextConfigHeaders[key.slice(NEXT_CONFIG_HEADER_PREFIX_LEN)] = value;
    } else {
      requestHeaders[key] = value;
    }
  }
  return {
    requestHeaders: { ...requestHeaders, ...middlewareHeaders },
    // The routing already dropped the `next.config` headers that must not take precedence.
    responseHeaders: { ...middlewareHeaders, ...nextConfigHeaders }
  };
}
function getMergeHeadersPriority(event, nextConfigHeaders, middlewareHeaders) {
  const getPriority = globalThis.openNextConfig.dangerous?.headersAndCookiesPriority;
  if (!getPriority) {
    return "middleware";
  }
  const routedEvent = { ...event, headers: { ...event.headers } };
  applyResponseHeaders(routedEvent, nextConfigHeaders, middlewareHeaders);
  routedEvent.headers = splitRoutingHeaders(routedEvent.headers).requestHeaders;
  return getPriority(routedEvent);
}
async function routingHandler(initialEvent, { assetResolver }) {
  let event = initialEvent;
  let pageEvent = event;
  try {
    const { origin, pathname } = new URL(event.url);
    const normalizedPath = normalizePathEncoding(pathname);
    if (normalizedPath !== event.rawPath) {
      const queryIndex = event.url.indexOf("?");
      event = {
        ...event,
        rawPath: normalizedPath,
        url: `${origin}${normalizedPath}${queryIndex === -1 ? "" : event.url.slice(queryIndex)}`
      };
    }
    for (const [openNextGeoName, nextGeoName] of Object.entries(geoHeaderToNextHeader)) {
      const value = event.headers[openNextGeoName];
      if (value) {
        event.headers[nextGeoName] = value;
      }
    }
    for (const key of Object.keys(event.headers)) {
      const lowerCaseKey = key.toLowerCase();
      if (lowerCaseKey.startsWith(INTERNAL_HEADER_PREFIX) || lowerCaseKey.startsWith(MIDDLEWARE_HEADER_PREFIX) || NEXT_INTERNAL_HEADERS.includes(lowerCaseKey)) {
        delete event.headers[key];
      }
    }
    let nextConfigHeaders = getNextConfigHeaders(event, ConfigHeaders);
    let eventOrResult = fixDataPage(event, BuildId);
    if (isInternalResult(eventOrResult)) {
      return eventOrResult;
    }
    pageEvent = eventOrResult;
    if (eventOrResult.rawPath !== new URL(eventOrResult.url).pathname) {
      return {
        type: eventOrResult.type,
        statusCode: 404,
        body: emptyReadableStream(),
        headers: {
          "cache-control": NO_STORE_CACHE_CONTROL
        },
        isBase64Encoded: false
      };
    }
    const redirect = handleRedirects(eventOrResult, RoutesManifest.redirects);
    if (redirect) {
      redirect.headers.Location = normalizeLocationHeader(redirect.headers.Location, event.url, true);
      debug("redirect", redirect);
      return redirect;
    }
    const middlewareEventOrResult = await handleMiddleware(
      eventOrResult,
      // We need to pass the initial search without any decoding
      // TODO: we'd need to refactor InternalEvent to include the initial querystring directly
      // Should be done in another PR because it is a breaking change
      new URL(event.url).search
    );
    if (isInternalResult(middlewareEventOrResult)) {
      return middlewareEventOrResult;
    }
    const middlewareHeadersPrioritized = globalThis.openNextConfig.dangerous?.middlewareHeadersOverrideNextConfigHeaders ?? false;
    const middlewareHeaders = middlewareEventOrResult.responseHeaders ?? {};
    if (middlewareHeadersPrioritized) {
      nextConfigHeaders = Object.fromEntries(Object.entries(nextConfigHeaders).filter(([key]) => !Object.hasOwn(middlewareHeaders, key)));
    }
    let isExternalRewrite = middlewareEventOrResult.isExternalRewrite ?? false;
    eventOrResult = middlewareEventOrResult;
    const applyCheckedRewrites = async (currentEvent, rewrites) => {
      let assetResult;
      const rewrite = await handleAllRewrites(currentEvent, rewrites, async (rewritten) => {
        if (isNextImageRoute(rewritten.rawPath)) {
          return true;
        }
        assetResult = await assetResolver?.maybeGetAssetResult?.(rewritten);
        if (assetResult) {
          return true;
        }
        return matchesRoute(rewritten);
      });
      if (assetResult) {
        applyResponseHeaders(assetResult, nextConfigHeaders, middlewareHeaders);
      }
      return { ...rewrite, assetResult };
    };
    if (!isExternalRewrite) {
      const beforeRewrite = await handleAllRewrites(eventOrResult, RoutesManifest.rewrites.beforeFiles);
      eventOrResult = beforeRewrite.internalEvent;
      isExternalRewrite = beforeRewrite.isExternalRewrite;
      if (!isExternalRewrite && !isNextImageRoute(eventOrResult.rawPath)) {
        const assetResult = await assetResolver?.maybeGetAssetResult?.(eventOrResult);
        if (assetResult) {
          applyResponseHeaders(assetResult, nextConfigHeaders, middlewareHeaders);
          return assetResult;
        }
      }
    }
    if (RoutesManifest.rewrites.afterFiles.length > 0 && !(isExternalRewrite || isNextImageRoute(eventOrResult.rawPath) || staticRouteMatcher(eventOrResult.rawPath).length > 0)) {
      const afterRewrite = await applyCheckedRewrites(eventOrResult, RoutesManifest.rewrites.afterFiles);
      if (afterRewrite.assetResult) {
        return afterRewrite.assetResult;
      }
      eventOrResult = afterRewrite.internalEvent;
      isExternalRewrite = afterRewrite.isExternalRewrite;
    }
    if (RoutesManifest.rewrites.fallback.length > 0 && !(isExternalRewrite || isNextImageRoute(eventOrResult.rawPath) || matchesRoute(eventOrResult))) {
      const fallbackRewrite = await applyCheckedRewrites(eventOrResult, RoutesManifest.rewrites.fallback);
      if (fallbackRewrite.assetResult) {
        return fallbackRewrite.assetResult;
      }
      eventOrResult = fallbackRewrite.internalEvent;
      isExternalRewrite = fallbackRewrite.isExternalRewrite;
    }
    let isISR = false;
    if (!isExternalRewrite) {
      const fallbackResult = handleFallbackFalse(eventOrResult, PrerenderManifest);
      eventOrResult = fallbackResult.event;
      isISR = fallbackResult.isISR;
    }
    let resolvedRoutes = [
      ...staticRouteMatcher(eventOrResult.rawPath),
      ...dynamicRouteMatcher(eventOrResult.rawPath)
    ];
    if (!(isExternalRewrite || isNextImageRoute(eventOrResult.rawPath) || resolvedRoutes.length > 0) || // Next.js versions before 16.4.5 treat a param whose value is its placeholder (e.g. `[slug]`) as unresolved.
    // Next.js receives both the rawPath and the URL pathname, which is normalized (e.g. dot segments).
    !isExternalRewrite && [eventOrResult.rawPath, new URL(eventOrResult.url).pathname].some(hasRouteParamPlaceholder)) {
      resolvedRoutes = [];
      eventOrResult = {
        ...eventOrResult,
        rawPath: "/404",
        url: constructNextUrl(eventOrResult.url, "/404"),
        headers: {
          ...eventOrResult.headers,
          "x-middleware-response-cache-control": NO_STORE_CACHE_CONTROL
        }
      };
    }
    if (globalThis.openNextConfig.dangerous?.enableCacheInterception && !isExternalRewrite && !isInternalResult(eventOrResult)) {
      debug("Cache interception enabled");
      const interceptedEvent = eventOrResult;
      eventOrResult = await cacheInterceptor(interceptedEvent, resolvedRoutes);
      if (isInternalResult(eventOrResult)) {
        const cachedPolicy = eventOrResult.headers[CACHE_CONTROL_HEADER];
        applyResponseHeaders(eventOrResult, nextConfigHeaders, middlewareHeaders, getMergeHeadersPriority(interceptedEvent, nextConfigHeaders, middlewareHeaders));
        if (cachedPolicy !== void 0) {
          eventOrResult.headers[CACHE_CONTROL_HEADER] = resolveCacheControl(cachedPolicy, eventOrResult.headers[CACHE_CONTROL_HEADER]);
        }
        return eventOrResult;
      }
    }
    applyResponseHeaders(eventOrResult, nextConfigHeaders, middlewareHeaders);
    debug("resolvedRoutes", resolvedRoutes);
    return {
      internalEvent: eventOrResult,
      isExternalRewrite,
      origin: false,
      isISR,
      resolvedRoutes,
      initialURL: event.url,
      locale: getRequestLocale(pageEvent, eventOrResult.rawPath),
      rewriteStatusCode: middlewareEventOrResult.rewriteStatusCode
    };
  } catch (e) {
    error("Error in routingHandler", e);
    return {
      internalEvent: {
        type: "core",
        method: "GET",
        rawPath: "/500",
        url: constructNextUrl(event.url, "/500"),
        headers: {
          ...event.headers
        },
        query: event.query,
        cookies: event.cookies,
        remoteAddress: event.remoteAddress
      },
      isExternalRewrite: false,
      origin: false,
      isISR: false,
      resolvedRoutes: [],
      initialURL: event.url,
      locale: getRequestLocale(pageEvent, pageEvent.rawPath)
    };
  }
}
function matchesRoute(event) {
  return staticRouteMatcher(event.rawPath).length > 0 || dynamicRouteMatcher(event.rawPath).length > 0 && handleFallbackFalse(event, PrerenderManifest).event === event;
}
function isNextImageRoute(path3) {
  const imagePath = `${NextConfig.basePath ?? ""}/_next/image`;
  return path3 === imagePath || path3 === `${imagePath}/`;
}
function isInternalResult(eventOrResult) {
  return eventOrResult != null && "statusCode" in eventOrResult;
}

// node_modules/@opennextjs/aws/dist/adapters/middleware.js
globalThis.internalFetch = fetch;
globalThis.__openNextAls = new AsyncLocalStorage();
var defaultHandler = async (internalEvent, options) => {
  const middlewareConfig = globalThis.openNextConfig.middleware;
  const originResolver = await resolveOriginResolver(middlewareConfig?.originResolver);
  const externalRequestProxy = await resolveProxyRequest(middlewareConfig?.override?.proxyExternalRequest);
  const assetResolver = await resolveAssetResolver(middlewareConfig?.assetResolver);
  const requestId = Math.random().toString(36);
  return runWithOpenNextRequestContext({
    isISRRevalidation: isISRRevalidationRequest(internalEvent.headers),
    waitUntil: options?.waitUntil,
    requestId
  }, async () => {
    const result = await routingHandler(internalEvent, { assetResolver });
    if ("internalEvent" in result) {
      debug("Middleware intercepted event", internalEvent);
      if (!result.isExternalRewrite) {
        const origin = await originResolver.resolve(result.internalEvent.rawPath);
        return {
          type: "middleware",
          internalEvent: {
            ...result.internalEvent,
            headers: {
              ...result.internalEvent.headers,
              [INTERNAL_HEADER_INITIAL_URL]: result.initialURL,
              [INTERNAL_HEADER_RESOLVED_ROUTES]: JSON.stringify(result.resolvedRoutes),
              [INTERNAL_EVENT_REQUEST_ID]: requestId,
              [INTERNAL_HEADER_REWRITE_STATUS_CODE]: String(result.rewriteStatusCode)
            }
          },
          isExternalRewrite: result.isExternalRewrite,
          origin,
          isISR: result.isISR,
          initialURL: result.initialURL,
          resolvedRoutes: result.resolvedRoutes
        };
      }
      try {
        return externalRequestProxy.proxy(result.internalEvent);
      } catch (e) {
        error("External request failed.", e);
        return {
          type: "middleware",
          internalEvent: {
            ...result.internalEvent,
            headers: {
              ...result.internalEvent.headers,
              [INTERNAL_EVENT_REQUEST_ID]: requestId
            },
            rawPath: "/500",
            url: constructNextUrl(result.internalEvent.url, "/500"),
            method: "GET"
          },
          // On error we need to rewrite to the 500 page which is an internal rewrite
          isExternalRewrite: false,
          origin: false,
          isISR: result.isISR,
          initialURL: result.internalEvent.url,
          resolvedRoutes: [{ route: "/500", type: "page" }]
        };
      }
    }
    if (process.env.OPEN_NEXT_REQUEST_ID_HEADER || globalThis.openNextDebug) {
      result.headers[INTERNAL_EVENT_REQUEST_ID] = requestId;
    }
    debug("Middleware response", result);
    return result;
  });
};
var handler2 = await createGenericHandler({
  handler: defaultHandler,
  type: "middleware"
});
var middleware_default = {
  fetch: handler2
};
export {
  middleware_default as default,
  handler2 as handler
};
