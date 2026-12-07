import { createServer, type IncomingMessage } from "node:http";
import { request } from "node:https";
import { connect } from "node:tls";
import type { Socket } from "node:net";

const proxyPort = Number(process.env.DEV_TUNNEL_PROXY_PORT ?? 5174);
const targetHost = process.env.DEV_TUNNEL_TARGET_HOST ?? "127.0.0.1";
const targetPort = Number(process.env.DEV_TUNNEL_TARGET_PORT ?? 5173);

function buildHeaders(req: IncomingMessage) {
  return {
    ...req.headers,
    host: req.headers.host ?? `${targetHost}:${targetPort}`
  };
}

const server = createServer((clientReq, clientRes) => {
  const targetReq = request(
    {
      host: targetHost,
      port: targetPort,
      method: clientReq.method,
      path: clientReq.url,
      headers: buildHeaders(clientReq),
      rejectUnauthorized: false
    },
    (targetRes) => {
      clientRes.writeHead(targetRes.statusCode ?? 502, targetRes.headers);
      targetRes.pipe(clientRes);
    }
  );

  targetReq.on("error", (error) => {
    clientRes.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    clientRes.end(`dev tunnel proxy failed: ${error.message}`);
  });

  clientReq.pipe(targetReq);
});

server.on("upgrade", (req, socket, head) => {
  const targetSocket = connect(
    {
      host: targetHost,
      port: targetPort,
      rejectUnauthorized: false
    },
    () => {
      targetSocket.write(
        `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n` +
          Object.entries(buildHeaders(req))
            .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`)
            .join("\r\n") +
          "\r\n\r\n"
      );
      targetSocket.write(head);
      socket.pipe(targetSocket).pipe(socket);
    }
  );

  targetSocket.on("error", () => {
    socket.destroy();
  });
});

server.listen(proxyPort, "127.0.0.1", () => {
  console.log(
    `Dev tunnel proxy listening on http://127.0.0.1:${proxyPort} -> https://${targetHost}:${targetPort}`
  );
});
