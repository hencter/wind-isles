import {readFileSync,writeFileSync,copyFileSync,mkdirSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root = fileURLToPath(new URL('../',import.meta.url));
const out = join(root,'dist');
const game = join(root,'output','WindIsles');
const allowed = ['index.html','cover.jpg','icon.svg','_headers','Three-LICENSE.txt'];
mkdirSync(out,{recursive:true});
for (const n of readdirSync(out)) {
  if (!allowed.includes(n)) throw Error('Unexpected file in dist: '+n);
}
const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).href.replace(/\/$/,'') : '';
const text = '和 MICA、KITE 与小猫 Mochi 飞越群岛。自由飞行、露营、看极光，打开浏览器就能玩。';
const tags = [
  '<meta name="description" content="'+text+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:title" content="风屿漫游 · Wind Isles">',
  '<meta property="og:description" content="'+text+'">',
  '<meta property="og:image" content="'+origin+'/cover.jpg">',
  '<meta property="og:image:width" content="1440">',
  '<meta property="og:image:height" content="840">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<link rel="icon" type="image/svg+xml" href="./icon.svg">'
];
if (origin) tags.push('<meta property="og:url" content="'+origin+'/">');
const html = readFileSync(join(game,'index.html'),'utf8');
if (!html.includes('<title>风屿漫游') || html.includes('window.playtest=')) throw Error('Missing release build');
writeFileSync(join(out,'index.html'),html.replace('</title>',()=>'</title>\n'+tags.join('\n')));
copyFileSync(join(game,'封面.jpg'),join(out,'cover.jpg'));
copyFileSync(join(game,'Three-LICENSE.txt'),join(out,'Three-LICENSE.txt'));
for(const n of ['icon.svg','_headers'])copyFileSync(join(root,'web',n),join(out,n));
console.log('Ready:',out,origin);
