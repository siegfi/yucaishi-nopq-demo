'use strict';
// 保留舊書籤，只轉往固定的站內路徑，不轉送私人參數。
const pages={quiz:'tools.html#quiz',scores:'tools.html#scores',rules:'tools.html#scores',member:'tools.html#member',medical:'program.html',courses:'program.html',camp:'camp.html'};
const key=location.hash.slice(1);
const home=location.protocol==='file:'?'../index.html':'../';
location.replace(Object.hasOwn(pages,key)?pages[key]:home+(/^path[123]$/.test(key)?location.hash:''));