import {PDFDocument} from 'pdf-lib';
import {zipOriginalFiles} from '../shared/file-bundles.mjs';
export async function combineExternalCertificates(files){
 if(!files.length)throw Error('Aucun certificat joint à exporter.');
 if(files.reduce((n,f)=>n+f.bytes.byteLength,0)>100*1024*1024)throw Error('Limitez chaque export à 100 Mo.');
 const pdf=await PDFDocument.create();
 for(const file of files){try{
  const bytes=new Uint8Array(file.bytes);
  if(file.mime==='application/pdf'){const original=await PDFDocument.load(bytes);for(const page of await pdf.copyPages(original,original.getPageIndices()))pdf.addPage(page);}
  else{const image=file.mime==='image/png'?await pdf.embedPng(bytes):await pdf.embedJpg(bytes),page=pdf.addPage([595.28,841.89]),scale=Math.min(555.28/image.width,801.89/image.height);page.drawImage(image,{x:(595.28-image.width*scale)/2,y:(841.89-image.height*scale)/2,width:image.width*scale,height:image.height*scale});}
 }catch{throw Error('Impossible d’assembler « '+file.name+' ». Téléchargez les originaux en ZIP pour conserver ce document.');}}
 return pdf.save();
}
if(typeof window!=='undefined')window.WalyahCertificateFiles={combineExternalCertificates,zipOriginalFiles};
