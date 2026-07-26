import type { CodegenLanguage, RequestDraft } from "../types";
import { resolveRequestDraft } from "./resolve-request";

function escapeSingle(s: string): string {
  return s.replace(/'/g, `'\\''`);
}

function escapeBackticks(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$/g, "\\$");
}

function headerEntries(headers: Record<string, string>): [string, string][] {
  return Object.entries(headers);
}

export function generateCode(
  language: CodegenLanguage,
  draft: RequestDraft,
  variables: Record<string, string>
): string {
  const resolved = resolveRequestDraft(draft, variables);
  const { method, url, headers, body } = resolved;
  const hasBody = body !== null && method !== "GET" && method !== "HEAD";

  switch (language) {
    case "curl":
      return generateCurl(method, url, headers, hasBody ? body : null);
    case "javascript-fetch":
      return generateJsFetch(method, url, headers, hasBody ? body : null, false);
    case "typescript-fetch":
      return generateJsFetch(method, url, headers, hasBody ? body : null, true);
    case "javascript-axios":
      return generateAxios(method, url, headers, hasBody ? body : null);
    case "python-requests":
      return generatePython(method, url, headers, hasBody ? body : null);
    case "go":
      return generateGo(method, url, headers, hasBody ? body : null);
    case "java":
      return generateJava(method, url, headers, hasBody ? body : null);
    case "php":
      return generatePhp(method, url, headers, hasBody ? body : null);
    default:
      return "";
  }
}

export function generateCurl(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const lines = [`curl --request ${method} \\`, `  --url '${escapeSingle(url)}'`];
  for (const [k, v] of headerEntries(headers)) {
    lines[lines.length - 1] += " \\";
    lines.push(`  --header '${escapeSingle(`${k}: ${v}`)}'`);
  }
  if (body !== null) {
    lines[lines.length - 1] += " \\";
    lines.push(`  --data '${escapeSingle(body)}'`);
  }
  return lines.join("\n");
}

function generateJsFetch(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null,
  typescript: boolean
): string {
  const headerObj = JSON.stringify(headers, null, 2);
  const opts: string[] = [`  method: '${method}'`, `  headers: ${headerObj}`];
  if (body !== null) {
    opts.push(`  body: ${JSON.stringify(body)}`);
  }
  const resType = typescript ? ": Response" : "";
  return `const response${resType} = await fetch('${url}', {
${opts.join(",\n")}
});

const data = await response.text();
console.log(response.status, data);`;
}

function generateAxios(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const lower = method.toLowerCase();
  if (body !== null) {
    return `import axios from 'axios';

const response = await axios.${lower}('${url}', ${JSON.stringify(body)}, {
  headers: ${JSON.stringify(headers, null, 2)}
});

console.log(response.status, response.data);`;
  }
  return `import axios from 'axios';

const response = await axios.${lower}('${url}', {
  headers: ${JSON.stringify(headers, null, 2)}
});

console.log(response.status, response.data);`;
}

function generatePython(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const headerLines = Object.entries(headers)
    .map(([k, v]) => `    "${k}": "${v.replace(/"/g, '\\"')}",`)
    .join("\n");
  if (body !== null) {
    return `import requests

url = "${url}"
headers = {
${headerLines}
}
data = ${JSON.stringify(body)}

response = requests.request("${method}", url, headers=headers, data=data)
print(response.status_code)
print(response.text)`;
  }
  return `import requests

url = "${url}"
headers = {
${headerLines}
}

response = requests.request("${method}", url, headers=headers)
print(response.status_code)
print(response.text)`;
}

function generateGo(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const headerSets = Object.entries(headers)
    .map(([k, v]) => `\treq.Header.Set("${k}", "${v.replace(/"/g, '\\"')}")`)
    .join("\n");
  const bodySetup =
    body !== null
      ? `body := strings.NewReader(${JSON.stringify(body)})
	req, err := http.NewRequest("${method}", "${url}", body)`
      : `req, err := http.NewRequest("${method}", "${url}", nil)`;

  return `package main

import (
	"fmt"
	"io"
	"net/http"
	"strings"
)

func main() {
	${bodySetup}
	if err != nil {
		panic(err)
	}
${headerSets}

	res, err := http.DefaultClient.Do(req)
	if err != nil {
		panic(err)
	}
	defer res.Body.Close()
	data, _ := io.ReadAll(res.Body)
	fmt.Println(res.StatusCode)
	fmt.Println(string(data))
}`;
}

function generateJava(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const headerSets = Object.entries(headers)
    .map(
      ([k, v]) =>
        `            .header("${k}", "${v.replace(/"/g, '\\"')}")`
    )
    .join("\n");
  const bodyPart =
    body !== null
      ? `.method("${method}", HttpRequest.BodyPublishers.ofString(${JSON.stringify(body)}))`
      : `.method("${method}", HttpRequest.BodyPublishers.noBody())`;

  return `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

HttpClient client = HttpClient.newHttpClient();
HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create("${url}"))
${headerSets}
            ${bodyPart}
            .build();

HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
System.out.println(response.statusCode());
System.out.println(response.body());`;
}

function generatePhp(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: string | null
): string {
  const headerArr = Object.entries(headers)
    .map(([k, v]) => `    "${k}: ${v.replace(/"/g, '\\"')}",`)
    .join("\n");
  const bodyLine =
    body !== null ? `curl_setopt($ch, CURLOPT_POSTFIELDS, ${JSON.stringify(body)});` : "";

  return `<?php
$ch = curl_init('${escapeBackticks(url)}');
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, '${method}');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
${headerArr}
]);
${bodyLine}
$response = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
echo $status . PHP_EOL;
echo $response;`;
}

export const CODEGEN_LANGUAGES: { id: CodegenLanguage; label: string }[] = [
  { id: "curl", label: "cURL" },
  { id: "javascript-fetch", label: "JavaScript (Fetch)" },
  { id: "javascript-axios", label: "JavaScript (Axios)" },
  { id: "typescript-fetch", label: "TypeScript (Fetch)" },
  { id: "python-requests", label: "Python (Requests)" },
  { id: "go", label: "Go" },
  { id: "java", label: "Java" },
  { id: "php", label: "PHP" },
];
