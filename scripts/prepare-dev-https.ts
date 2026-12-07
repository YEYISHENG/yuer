import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { hostname, networkInterfaces } from "node:os";
import { resolve } from "node:path";

const certDir = resolve(".dev-certs");
const caKeyPath = resolve(certDir, "weixin-ext-dev-ca.key");
const caCertPath = resolve(certDir, "weixin-ext-dev-ca.crt");
const keyPath = resolve(certDir, "weixin-ext-dev.key");
const certPath = resolve(certDir, "weixin-ext-dev.crt");
const csrPath = resolve(certDir, "weixin-ext-dev.csr");
const configPath = resolve(certDir, "openssl.cnf");

function listLocalIps() {
  const ips = new Set(["127.0.0.1"]);

  Object.values(networkInterfaces()).forEach((addresses) => {
    addresses?.forEach((address) => {
      if (address.family === "IPv4" && !address.internal) {
        ips.add(address.address);
      }
    });
  });

  process.env.VITE_DEV_HTTPS_IPS?.split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .forEach((ip) => ips.add(ip));

  return Array.from(ips);
}

function listLocalDnsNames() {
  const names = new Set(["localhost", "weixin-ext-dev.local"]);
  const localHostname = hostname().replace(/\.$/, "");

  if (localHostname) {
    names.add(localHostname);
  }

  try {
    const status = JSON.parse(execFileSync("tailscale", ["status", "--json"], { encoding: "utf8" }));
    const tailscaleDnsName = status?.Self?.DNSName?.replace(/\.$/, "");

    if (tailscaleDnsName) {
      names.add(tailscaleDnsName);
    }
  } catch {
    // Tailscale is optional; local HTTPS should still work without it.
  }

  process.env.VITE_DEV_HTTPS_DNS?.split(",")
    .map((value) => value.trim().replace(/\.$/, ""))
    .filter(Boolean)
    .forEach((name) => names.add(name));

  return Array.from(names);
}

function writeOpenSslConfig(ips: string[], dnsNames: string[]) {
  const dnsEntries = dnsNames.map((name, index) => `DNS.${index + 1} = ${name}`).join("\n");
  const ipEntries = ips.map((ip, index) => `IP.${index + 1} = ${ip}`).join("\n");

  writeFileSync(
    configPath,
    `[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
req_extensions = req_ext

[dn]
CN = weixin-ext-dev.local

[req_ext]
subjectAltName = @alt_names

[server_ext]
subjectAltName = @alt_names
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth

[alt_names]
${dnsEntries}
${ipEntries}
`,
    "utf8"
  );
}

mkdirSync(certDir, { recursive: true });

const ips = listLocalIps();
const dnsNames = listLocalDnsNames();
writeOpenSslConfig(ips, dnsNames);

let generatedCa = false;

if (!existsSync(caKeyPath) || !existsSync(caCertPath)) {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-sha256",
      "-nodes",
      "-days",
      "3650",
      "-keyout",
      caKeyPath,
      "-out",
      caCertPath,
      "-subj",
      "/CN=weixin-ext local dev CA"
    ],
    { stdio: "inherit" }
  );
  console.log(`已生成 HTTPS 本地开发 CA：${caCertPath}`);
  generatedCa = true;
}

if (generatedCa || !existsSync(keyPath) || !existsSync(certPath) || !existsSync(caCertPath)) {
  execFileSync(
    "openssl",
    ["req", "-newkey", "rsa:2048", "-sha256", "-nodes", "-keyout", keyPath, "-out", csrPath, "-config", configPath],
    { stdio: "inherit" }
  );
  execFileSync(
    "openssl",
    [
      "x509",
      "-req",
      "-in",
      csrPath,
      "-CA",
      caCertPath,
      "-CAkey",
      caKeyPath,
      "-CAcreateserial",
      "-out",
      certPath,
      "-days",
      "825",
      "-sha256",
      "-extensions",
      "server_ext",
      "-extfile",
      configPath
    ],
    { stdio: "inherit" }
  );
  console.log(`已生成 HTTPS 开发证书：${certPath}`);
} else {
  console.log(`已存在 HTTPS 开发证书：${certPath}`);
}

console.log(`浏览器如不信任开发证书，请导入本地 CA：${caCertPath}`);
