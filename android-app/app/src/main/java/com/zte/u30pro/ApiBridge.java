package com.zte.u30pro;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Iterator;
import java.util.Map;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Native bridge for the U30Pro control WebView.
 * Replicates the signing + API logic of the original Node proxy server so the
 * app can talk to the device directly (no CORS, no local server required).
 */
public class ApiBridge {
    private static final String SIGN_SECRET = "minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd";
    private static final String PREF = "u30pro_cfg";

    private final Context ctx;
    private String host, port, password;
    private String authToken;
    private String cookie = "";
    private long adTs = 0;
    private String adValue = null;
    private final Object adLock = new Object();

    public ApiBridge(Context ctx) {
        this.ctx = ctx;
        SharedPreferences sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        this.host = sp.getString("host", "192.168.0.1");
        this.port = sp.getString("port", "2333");
        this.password = sp.getString("password", "admin");
        refreshAuth();
    }

    private String base() { return "http://" + host + ":" + port; }

    private void refreshAuth() {
        try { authToken = sha256hex(password).toLowerCase(); }
        catch (Exception e) { authToken = ""; }
    }

    // ---------- crypto ----------
    private static byte[] sha256Bytes(byte[] d) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(d);
    }
    private static String sha256hex(String s) throws Exception {
        return bytesToHex(sha256Bytes(s.getBytes(StandardCharsets.UTF_8)));
    }
    private static String bytesToHex(byte[] b) {
        StringBuilder sb = new StringBuilder(b.length * 2);
        for (byte x : b) sb.append(String.format("%02x", x & 0xff));
        return sb.toString();
    }
    private static String kanoSign(String method, String pathname, String t) throws Exception {
        String msg = "minikano" + method.toUpperCase() + pathname + t;
        Mac mac = Mac.getInstance("HmacMD5");
        mac.init(new SecretKeySpec(SIGN_SECRET.getBytes(StandardCharsets.UTF_8), "HmacMD5"));
        byte[] hmac = mac.doFinal(msg.getBytes(StandardCharsets.UTF_8)); // 16 bytes
        int half = hmac.length / 2; // 8
        byte[] a = sha256Bytes(Arrays.copyOfRange(hmac, 0, half));
        byte[] b = sha256Bytes(Arrays.copyOfRange(hmac, half, hmac.length));
        byte[] concat = new byte[a.length + b.length];
        System.arraycopy(a, 0, concat, 0, a.length);
        System.arraycopy(b, 0, concat, a.length, b.length);
        return bytesToHex(sha256Bytes(concat));
    }

    // ---------- HTTP ----------
    private static class Resp { int status; String text; Resp(int s, String t) { status = s; text = t; } }

    private Resp signedFetch(String apiPath, String method, String bodyStr, boolean json,
                             boolean useCookie, boolean useAuth) throws Exception {
        String t = String.valueOf(System.currentTimeMillis());
        String pathname = apiPath.split("\\?")[0];
        HttpURLConnection conn = (HttpURLConnection) new URL(base() + apiPath).openConnection();
        conn.setRequestMethod(method);
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("kano-t", t);
        conn.setRequestProperty("kano-sign", kanoSign(method, pathname, t));
        if (useAuth) conn.setRequestProperty("authorization", authToken);
        if (useCookie && !cookie.isEmpty()) conn.setRequestProperty("Cookie", cookie);
        if (bodyStr != null) {
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", json
                    ? "application/json; charset=utf-8"
                    : "application/x-www-form-urlencoded");
            OutputStream os = conn.getOutputStream();
            os.write(bodyStr.getBytes(StandardCharsets.UTF_8));
            os.flush();
            os.close();
        }
        int status = conn.getResponseCode();
        String kc = conn.getHeaderField("kano-cookie");
        if (kc != null && !kc.isEmpty()) cookie = kc.split(";")[0];
        InputStream is = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
        String text = is == null ? "" : readAll(is);
        conn.disconnect();
        return new Resp(status, text);
    }

    private static String readAll(InputStream is) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
        is.close();
        return new String(bos.toByteArray(), StandardCharsets.UTF_8);
    }

    private JSONObject getJson(String apiPath) throws Exception {
        Resp r = signedFetch(apiPath, "GET", null, false, true, true);
        if (r.text == null || r.text.isEmpty()) return new JSONObject();
        try { return new JSONObject(r.text); }
        catch (Exception e) { return new JSONObject().put("raw", r.text); }
    }

    private String getAD() throws Exception {
        synchronized (adLock) {
            if (adValue != null && System.currentTimeMillis() - adTs < 60000) return adValue;
            JSONObject ver = getJson("/api/goform/goform_get_cmd_process?isTest=false&cmd=wa_inner_version,cr_version&_=" + System.currentTimeMillis());
            JSONObject rd = getJson("/api/goform/goform_get_cmd_process?isTest=false&cmd=RD&_=" + System.currentTimeMillis());
            String v = optStr(ver, "wa_inner_version");
            String c = optStr(ver, "cr_version");
            String rds = optStr(rd, "RD");
            if (v.isEmpty() || rds.isEmpty()) throw new Exception("无法获取版本信息或 RD");
            adValue = sha256hex(sha256hex(v + c) + rds);
            adTs = System.currentTimeMillis();
            return adValue;
        }
    }

    private JSONObject postCommand(String goformId, JSONObject params) throws Exception {
        String AD = getAD();
        StringBuilder body = new StringBuilder();
        body.append("goformId=").append(enc(goformId));
        body.append("&isTest=false");
        body.append("&AD=").append(enc(AD));
        if (params != null) {
            Iterator<String> it = params.keys();
            while (it.hasNext()) {
                String k = it.next();
                body.append("&").append(enc(k)).append("=").append(enc(String.valueOf(params.opt(k))));
            }
        }
        Resp r = signedFetch("/api/goform/goform_set_cmd_process", "POST", body.toString(), false, true, true);
        adValue = null; // command changes AD
        JSONObject out;
        if (r.text == null || r.text.isEmpty()) out = new JSONObject().put("result", "ok");
        else { try { out = new JSONObject(r.text); } catch (Exception e) { out = new JSONObject().put("raw", r.text); } }
        return out;
    }

    // ---------- helpers ----------
    private static String enc(String s) throws Exception { return URLEncoder.encode(s == null ? "" : s, "UTF-8"); }
    private static String dec(String s) { try { return URLDecoder.decode(s, "UTF-8"); } catch (Exception e) { return s; } }
    private static String optStr(JSONObject o, String k) { try { return o.has(k) ? String.valueOf(o.get(k)) : ""; } catch (Exception e) { return ""; } }

    private static Map<String, String> queryParams(String path) throws Exception {
        java.util.LinkedHashMap<String, String> m = new java.util.LinkedHashMap<>();
        int q = path.indexOf('?');
        if (q < 0) return m;
        String qs = path.substring(q + 1);
        for (String pair : qs.split("&")) {
            if (pair.isEmpty()) continue;
            int eq = pair.indexOf('=');
            String k = eq < 0 ? pair : pair.substring(0, eq);
            String v = eq < 0 ? "" : pair.substring(eq + 1);
            m.put(dec(k), dec(v));
        }
        return m;
    }

    // ---------- settings bridge ----------
    @JavascriptInterface
    public String getConfig() {
        JSONObject o = new JSONObject();
        try {
            o.put("host", host); o.put("port", port); o.put("password", password);
        } catch (Exception e) {}
        return o.toString();
    }

    @JavascriptInterface
    public String setConfig(String h, String p, String pw) {
        try {
            if (h != null && !h.trim().isEmpty()) host = h.trim();
            if (p != null && !p.trim().isEmpty()) port = p.trim();
            if (pw != null) password = pw;
            SharedPreferences sp = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            sp.edit().putString("host", host).putString("port", port).putString("password", password).apply();
            refreshAuth();
            cookie = ""; adValue = null;
            return "{\"ok\":true}";
        } catch (Exception e) { return errJson(e); }
    }

    // ---------- main bridge ----------
    @JavascriptInterface
    public String call(String method, String path, String body) {
        try { return route(method.toUpperCase(), path, body == null ? "" : body); }
        catch (Exception e) { return errJson(e); }
    }

    private static String errJson(Exception e) {
        try { return new JSONObject().put("ok", false).put("error", String.valueOf(e.getMessage())).toString(); }
        catch (Exception x) { return "{\"ok\":false,\"error\":\"error\"}"; }
    }

    private String route(String method, String path, String body) throws Exception {
        JSONObject out = new JSONObject();

        if (path.equals("/api/status") && method.equals("GET")) {
            JSONObject base = getJson("/api/baseDeviceInfo");
            JSONObject conn = getJson("/api/connInfo");
            JSONObject ver = getJson("/api/version_info");
            out.put("ok", true).put("base", base).put("conn", conn).put("version", ver);
            return out.toString();
        }

        if (path.startsWith("/api/cmd") && method.equals("GET")) {
            Map<String, String> q = queryParams(path);
            String cmd = q.get("cmd");
            if (cmd == null || cmd.isEmpty()) return new JSONObject().put("ok", false).put("error", "缺少 cmd").toString();
            StringBuilder qs = new StringBuilder();
            qs.append("multi_data=1&isTest=false&cmd=").append(cmd);
            for (Map.Entry<String, String> e : q.entrySet()) {
                if (e.getKey().equals("cmd") || e.getKey().equals("_")) continue;
                qs.append("&").append(enc(e.getKey())).append("=").append(enc(e.getValue()));
            }
            qs.append("&_=").append(System.currentTimeMillis());
            JSONObject data = getJson("/api/goform/goform_get_cmd_process?" + qs);
            out.put("ok", true).put("data", data);
            return out.toString();
        }

        if (path.equals("/api/command") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            String goformId = optStr(b, "goformId");
            if (goformId.isEmpty()) return new JSONObject().put("ok", false).put("error", "缺少 goformId").toString();
            JSONObject params = new JSONObject();
            Iterator<String> it = b.keys();
            while (it.hasNext()) { String k = it.next(); if (!k.equals("goformId")) params.put(k, b.get(k)); }
            JSONObject data = postCommand(goformId, params);
            out.put("ok", true).put("data", data);
            return out.toString();
        }

        if (path.equals("/api/login") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            try {
                String LD = optStr(getJson("/api/goform/goform_get_cmd_process?isTest=false&cmd=LD&_=" + System.currentTimeMillis()), "LD");
                String pw = b.has("password") && !optStr(b, "password").isEmpty() ? optStr(b, "password") : password;
                String pwHash = sha256hex(sha256hex(pw) + LD);
                JSONObject pb = new JSONObject();
                pb.put("goformId", "LOGIN_MULTI_USER").put("isTest", "false").put("password", pwHash)
                  .put("IP", "localhost").put("user", "admin");
                Resp r = signedFetch("/api/goform/goform_set_cmd_process", "POST", formOf(pb), false, false, true);
                out.put("ok", r.status == 200);
            } catch (Exception e) { out.put("ok", false).put("error", e.getMessage()); }
            return out.toString();
        }

        if (path.equals("/api/sms") && method.equals("GET")) {
            Map<String, String> q = queryParams(path);
            String page = q.containsKey("page") ? q.get("page") : "0";
            String per = q.containsKey("per") ? q.get("per") : "20";
            String qs = "multi_data=1&isTest=false&cmd=sms_data_total&page=" + page
                    + "&data_per_page=" + per + "&mem_store=1&order_by=10&_=" + System.currentTimeMillis();
            JSONObject data = getJson("/api/goform/goform_get_cmd_process?" + qs);
            out.put("ok", true).put("data", data);
            return out.toString();
        }

        if (path.equals("/api/sms/send") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            String number = optStr(b, "number"), content = optStr(b, "content");
            if (number.isEmpty() || content.isEmpty())
                return new JSONObject().put("ok", false).put("error", "缺少 number 或 content").toString();
            JSONObject params = new JSONObject().put("number", number).put("content", content);
            out.put("ok", true).put("data", postCommand("SEND_SMS", params));
            return out.toString();
        }

        if (path.equals("/api/sms/action") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            String id = optStr(b, "id");
            String cmd = "delete".equals(optStr(b, "action")) ? "DELETE_SMS" : "SET_MSG_READ";
            out.put("ok", true).put("data", postCommand(cmd, new JSONObject().put("id", id)));
            return out.toString();
        }

        if (path.equals("/api/shell") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            boolean root = b.optBoolean("root", false);
            String apiPath = root ? "/api/root_shell" : "/api/user_shell";
            JSONObject payload = new JSONObject();
            payload.put("command", optStr(b, "command"));
            if (root) payload.put("timeout", b.optInt("timeout", 10000));
            Resp r = signedFetch(apiPath, "POST", payload.toString(), true, true, true);
            JSONObject data;
            try { data = r.text.isEmpty() ? new JSONObject() : new JSONObject(r.text); }
            catch (Exception e) { data = new JSONObject().put("raw", r.text); }
            out.put("ok", r.status == 200).put("data", data);
            return out.toString();
        }

        if (path.equals("/api/custom-header") && method.equals("GET")) {
            JSONObject data = getJson("/api/get_custom_head");
            out.put("ok", true).put("text", optStr(data, "text"));
            return out.toString();
        }
        if (path.equals("/api/custom-header") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            JSONObject payload = new JSONObject().put("text", optStr(b, "text"));
            Resp r = signedFetch("/api/set_custom_head", "POST", payload.toString(), true, true, true);
            out.put("ok", true).put("status", r.status);
            return out.toString();
        }

        if (path.equals("/api/proxy") && method.equals("GET")) {
            Map<String, String> q = queryParams(path);
            String target = q.get("url");
            if (target == null || target.isEmpty())
                return new JSONObject().put("ok", false).put("error", "缺少 url").toString();
            String apiPath = target.startsWith("/") ? target : "/" + target;
            Resp r = signedFetch(apiPath, "GET", null, false, true, true);
            out.put("ok", r.status == 200).put("status", r.status).put("body", r.text);
            return out.toString();
        }

        return new JSONObject().put("ok", false).put("error", "未知接口 " + path).toString();
    }

    private static String formOf(JSONObject o) throws Exception {
        StringBuilder sb = new StringBuilder();
        Iterator<String> it = o.keys();
        boolean first = true;
        while (it.hasNext()) {
            String k = it.next();
            if (!first) sb.append("&");
            first = false;
            sb.append(enc(k)).append("=").append(enc(String.valueOf(o.get(k))));
        }
        return sb.toString();
    }
}
