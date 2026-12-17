/* ====================
- DeepFlood 自动签到脚本 - Cookie 获取
==================== */

const LOG_TAG        = "[DeepFlood]";
const COOKIE_CACHE_KEY   = "DF_COOKIE";
const COOKIE_EXPIRY_KEY  = "DF_COOKIE_EXPIRY";
const COOKIE_TTL_MS      = 30 * 24 * 60 * 60 * 1000;
const COOKIE_NEAR_DAYS   = 3;
const ERROR_MSG_MAX_LEN  = 200;

function buildTitle(module, result) {
    return `DeepFlood · ${module} · ${result}`;
}

function buildBody(pairs) {
    if (!Array.isArray(pairs)) return String(pairs || "");
    return pairs
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
        .map(([k, v]) => `${k}：${v}`)
        .join("\n");
}

function notify(module, result, subtitle, bodyPairs) {
    const title = buildTitle(module, result);
    const subStr = String(subtitle || "");
    const bodyStr = buildBody(bodyPairs);

    console.log(`${LOG_TAG} [通知发送] 标题: ${title} | 副标题: ${subStr} | 内容: ${bodyStr.replace(/\n/g, ' ')}`);

    if (typeof $notification !== "undefined" && $notification.post) {
        $notification.post(String(title), String(subStr), String(bodyStr));
    }
}

function notifyFailure({ module = "Task", subtitle, modeLabel, cookieStatus }) {
    const bodyPairs = [];
    if (modeLabel) bodyPairs.push(["模式", modeLabel]);
    if (cookieStatus) bodyPairs.push(["Cookie状态", cookieStatus]);

    notify(module, "失败", subtitle, bodyPairs);
}

function formatDate(ts) {
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm   = String(d.getMonth() + 1).padStart(2, "0");
    const dd   = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function handleCaptureCookie() {
    const allHeaders = $request.headers || {};
    const headerKeys = Object.keys(allHeaders);
    const getHeader  = (name) => {
        const key = headerKeys.find(k => k.toLowerCase() === name.toLowerCase());
        return key ? allHeaders[key] : "";
    };

    const cookie = getHeader("Cookie");

    if (!cookie || cookie.trim() === "") {
        console.log(`${LOG_TAG} 请求头中未发现 Cookie`);
        notifyFailure({
            module: "Cookie",
            subtitle: "未发现有效 Cookie，请登录并访问个人中心后重试"
        });
        return;
    }

    const now      = Date.now();
    const expiryAt = now + COOKIE_TTL_MS;

    const okCookie = $persistentStore.write(cookie, COOKIE_CACHE_KEY);
    const okExpiry = $persistentStore.write(String(expiryAt), COOKIE_EXPIRY_KEY);

    if (okCookie && okExpiry) {
        console.log(`${LOG_TAG} Cookie 已保存, 长度=${cookie.length}`);
        notify("Cookie", "成功", `已保存 Cookie(长度 ${cookie.length})`, [
            ["有效期至", formatDate(expiryAt)],
            ["说明",     "已可进行每日签到"],
        ]);
    } else {
        console.log(`${LOG_TAG} Cookie 写入持久化失败`);
        notifyFailure({
            module: "Cookie",
            subtitle: "存储失败，持久化数据写入失败"
        });
    }
}

const isGetHeader = typeof $request !== "undefined";

if (isGetHeader) {
    handleCaptureCookie();
}

$done({});