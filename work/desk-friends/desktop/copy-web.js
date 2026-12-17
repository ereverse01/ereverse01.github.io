// ../ 의 웹앱 파일을 web/ 으로 복사한다 (npm start / npm run build 전에 자동 실행)
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..'), dst = path.join(__dirname, 'web');
fs.mkdirSync(dst, { recursive: true });
['index.html', 'characters.js', 'three.module.js', 'three.core.js'].forEach(f => fs.copyFileSync(path.join(src, f), path.join(dst, f)));
console.log('web/ 복사 완료');
