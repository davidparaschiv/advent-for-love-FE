// Keep the system picker unrestricted to both photos and the camera.
export async function preparePhoto(file){
  const image=new Image()
  const url=URL.createObjectURL(file)
  try {
    image.src=url
    try {
      await image.decode()
    } catch {
      if(!/\.hei[cf]$/i.test(file.name)&&!/^image\/hei[cf]/i.test(file.type)) throw Error('Unsupported image')
      const {heicTo}=await import('./vendor/heic-to/heic-to.js')
      return preparePhoto(await heicTo({blob:file,type:'image/jpeg',quality:.92}))
    }
    if(file.type==='image/gif')return file
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight))
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
    const context=canvas.getContext('2d')
    context.imageSmoothingQuality='high'
    context.drawImage(image,0,0,canvas.width,canvas.height)
    const encode=type=>new Promise(resolve=>canvas.toBlob(resolve,type,.85))
    const webp=await encode('image/webp')
    if(webp?.type==='image/webp')return webp
    if(file.type==='image/png'&&webp)return webp
    const jpeg=await encode('image/jpeg')
    if(!jpeg)throw Error('Could not encode photo')
    return jpeg
  } finally {URL.revokeObjectURL(url)}
}
