// Shared by the archive and the stock viewer. Supports raw or HTTP-decoded data.
window.readDeskArchive = async function(path,binary=false){
  const response=await fetch(path,{credentials:'omit',signal:AbortSignal.timeout?.(32000)});
  if(!response.ok)throw Error('加载失败 '+path);
  if(!binary)return response.json();
  const raw=new Uint8Array(await response.arrayBuffer());
  if(raw[0]===123)return JSON.parse(new TextDecoder().decode(raw));
  if(!window.DecompressionStream)throw Error('请换用支持 gzip 解压的新版浏览器。');
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 };
