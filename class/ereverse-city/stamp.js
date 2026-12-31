/* 새로고침하면 바뀐 파일을 바로 받게, .js·.css 내용으로 만든 버전을 index.html 에 적는다.
   .js나 .css를 고치면 올리기 전에 `node stamp.js`. (`node stamp.js --check` 는 맞는지 보기만 한다) */
const fs = require("fs"), path = require("path"), page = path.join(__dirname, "index.html");
const files = fs.readdirSync(__dirname).filter(f => /\.(js|css)$/.test(f) && !/^(build|stamp)\.js$/.test(f)).sort(), h = require("crypto").createHash("md5");
files.forEach(f => h.update(f).update(fs.readFileSync(path.join(__dirname, f))));
const ver = h.digest("hex").slice(0, 8), old = fs.readFileSync(page, "utf8");
const now = old.replace(/((?:src|href)="[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, "$1?v=" + ver + '"').replace(/const FILE_VER='\w*'/, "const FILE_VER='" + ver + "'");
if (process.argv.includes("--check")) { if (now !== old) { console.error("버전이 옛것이에요. node stamp.js 를 실행하세요."); process.exit(1); } console.log("버전 맞음 " + ver); }
else { fs.writeFileSync(page, now); console.log("index.html 버전 " + ver); }
