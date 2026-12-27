// 作为技能附件发布，直接用 Node 24 执行。pngjs 安装在使用者的项目中。
export const SLICE_SPRITESHEET = String.raw`import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const [file,output,cols='4',rows='1',size='64']=process.argv.slice(2);
const [nx,ny,cell]=[cols,rows,size].map(Number);
if(!file||!output||![nx,ny,cell].every(n=>Number.isInteger(n)&&n>0)||cell<8||nx*ny*cell*cell>16777216)
  throw Error('Usage: node slice-spritesheet.ts input.png output-prefix cols rows cellSize');
const src=PNG.sync.read(readFileSync(file));
const {width:w,height:h,data}=src;
const mask=new Uint8Array(w*h);
for(let i=0;i<mask.length;i++){
  const [r,g,b,a]=data.subarray(i*4,i*4+4);
  if(a>127 && !(r>115 && b>105 && g<100 && r+b>g*3+145)) mask[i]=1;
}
// 在预期网格线两侧寻找空隙，处理跨过格线的手、脚和武器。
function split(counts:Uint32Array,n:number){
  const stride=counts.length/n;
  return Array.from({length:n+1},(_,k)=>{
    const at=Math.round(k*stride);
    if(k===0||k===n)return at;
    let best=at;
    for(let d=0;d<=stride*.28;d++)for(const i of [at-d,at+d]){
      if(counts[i]===0 && counts[i-1]===0)return i;
      if(counts[i]<counts[best])best=i;
    }
    console.warn('Check touching frames near',best);
    return best;
  });
}
const lines=new Uint32Array(h);
for(let i=0;i<mask.length;i++)lines[Math.floor(i/w)]+=mask[i];
const ys=split(lines,ny);
const boxes=[];
const owner=new Int32Array(w*h).fill(-1);
for(let j=0;j<ny;j++){
  const counts=new Uint32Array(w);
  for(let y=ys[j];y<ys[j+1];y++)for(let x=0;x<w;x++)counts[x]+=mask[y*w+x];
  const xs=split(counts,nx);
  // 相邻精灵的投影重叠时按连通区域归属，避免劈断武器。
  for(let start=ys[j]*w;start<ys[j+1]*w;start++){
    if(!mask[start]||owner[start]>=0)continue;
    const queue=[start];owner[start]=-2;
    let total=0;
    for(let q=0;q<queue.length;q++){
      const p=queue[q],cx=p%w;
      total+=cx;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const n=p+dy*w+dx;
        if(cx+dx<0||cx+dx>=w||n<ys[j]*w||n>=ys[j+1]*w||!mask[n]||owner[n]!==-1)continue;
        queue.push(n);owner[n]=-2;
      }
    }
    const col=xs.findIndex(x=>x>total/queue.length)-1;
    for(const p of queue)owner[p]=j*nx+col;
  }
  for(let i=0;i<nx;i++){
    let left=w,right=-1,top=h,bottom=-1;
    for(let y=ys[j];y<ys[j+1];y++)for(let x=0;x<w;x++){
      if(owner[y*w+x]!==j*nx+i)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<0)throw Error('Empty frame '+i+','+j+'; check columns and rows');
    boxes.push({left,top,width:right-left+1,height:bottom-top+1});
  }
}
const sheet=new PNG({width:nx*cell,height:ny*cell});
sheet.data.fill(0);
const scale=(cell-4)/Math.max(...boxes.flatMap(b=>[b.width,b.height]));
const frames=boxes.map((b,k)=>{
  const x=k%nx*cell,y=Math.floor(k/nx)*cell;
  const width=Math.max(1,Math.round(b.width*scale)),height=Math.max(1,Math.round(b.height*scale));
  const ox=x+Math.floor((cell-width)/2),oy=y+cell-2-height;
  for(let u=0;u<width;u++)for(let v=0;v<height;v++){
    const p=(b.top+Math.floor((v+.5)*b.height/height))*w+b.left+Math.floor((u+.5)*b.width/width);
    if(owner[p]!==k)continue;
    const dst=((oy+v)*sheet.width+ox+u)*4;
    data.copy(sheet.data,dst,4*p,4*p+3);sheet.data[dst+3]=255;
  }
  return {filename:String(k),frame:{x,y,w:cell,h:cell},rotated:false,trimmed:false,sourceSize:{w:cell,h:cell},pivot:{x:.5,y:(cell-2)/cell}};
});
writeFileSync(output+'.png',PNG.sync.write(sheet));
writeFileSync(output+'.json',JSON.stringify({frames,meta:{image:output.split('/').pop()+'.png',size:{w:sheet.width,h:sheet.height}}},null,2));
console.log(frames.length+' frames, baseline '+(cell-2));
`;
