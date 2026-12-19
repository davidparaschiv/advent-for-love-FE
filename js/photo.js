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
      return await heicTo({blob:file,type:'image/jpeg',quality:.92})
    }
    if(['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))return file
    const canvas=document.createElement('canvas')
    canvas.width=image.naturalWidth
    canvas.height=image.naturalHeight
    canvas.getContext('2d').drawImage(image,0,0)
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/jpeg',.92))
  } finally {URL.revokeObjectURL(url)}
}
