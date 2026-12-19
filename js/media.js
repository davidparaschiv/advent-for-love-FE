// Use the browser's native recording container, without forcing a codec.
export function voiceRecorder(host,item,saveRecording){
  const form=host.closest('form')
  const done=form.querySelector('button[type=submit]')
  host.innerHTML=`<div class="voice">
    <div class="voice-meter" aria-hidden="true">${'<i></i>'.repeat(31)}</div>
    <button type="button" class="mic">
      <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <rect x="11" y="3" width="10" height="17" rx="5"/><path d="M6 14a10 10 0 0 0 20 0M16 24v5m-5 0h10"/>
      </svg>
    </button>
    <time>00:00</time><span role="status"></span>
  </div>`
  const button=host.querySelector('button'), status=host.querySelector('span')
  const bars=Array.from(host.querySelectorAll('i'))
  const clock=host.querySelector('time')
  let stream,recorder,context,frame,disposed=false
  function state(label,busy=false){
    button.setAttribute('aria-label',label)
    status.textContent=label
    done.disabled=busy||!item.file
    button.disabled=busy&&!host.classList.contains('live')
  }
  function release(){
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach(track=>track.stop())
    stream=null
    context?.close().catch(()=>{})
    context=null
    host.classList.remove('live')
    bars.forEach(bar=>bar.style.height='')
  }
  function fail(message){
    release()
    state(item.file?'Record again':'Record')
    status.textContent=message
  }
  function meter(){
    let analyser,values
    try{
      context=new AudioContext()
      analyser=context.createAnalyser()
      analyser.fftSize=1024
      values=new Uint8Array(analyser.frequencyBinCount)
      context.createMediaStreamSource(stream).connect(analyser)
      context.resume().catch(()=>{})
    }catch{analyser=null}
    const start=performance.now()
    function update(){
      const seconds=Math.floor((performance.now()-start)/1000)
      clock.textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
      if(analyser){
        analyser.getByteFrequencyData(values)
        bars.forEach((bar,i)=>bar.style.height=(4+values[Math.abs(15-i)*3+2]/7)+'px')
      }
      frame=requestAnimationFrame(update)
    }
    update()
  }
  function dispose(){
    disposed=true
    if(recorder?.state==='recording')recorder.stop()
    release()
    window.removeEventListener('pagehide',dispose)
  }
  window.addEventListener('pagehide',dispose)
  state(item.file?'Record again':'Tap to record')
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    state(isSecureContext?'Recording is unavailable in this browser.':'Recording needs HTTPS or localhost.')
    button.disabled=true
    return dispose
  }
  button.onclick=async()=>{
    if(recorder?.state==='recording'){
      recorder.stop()
      release()
      state('Saving…',true)
      return
    }
    form.closest('dialog').querySelector('audio')?.pause()
    state('Allow microphone access',true)
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(disposed){release();return}
      const chunks=[]
      recorder=new MediaRecorder(stream)
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=()=>{
        recorder.onstop=null
        if(!disposed)fail('Recording failed. Try again.')
      }
      recorder.onstop=async()=>{
        if(disposed)return
        release()
        if(!chunks.length)return fail('No sound captured. Try again.')
        const blob=new Blob(chunks,{type:chunks[0].type||recorder.mimeType})
        state('Saving…',true)
        const bytes=await blob.arrayBuffer()
        if(disposed)return
        saveRecording({bytes,type:blob.type})
        state('Record again')
      }
      recorder.start()
      host.classList.add('live')
      state('Stop recording',true)
      meter()
    }catch(error){
      if(!disposed)fail(error.name==='NotAllowedError'?'Allow the microphone in site settings and try again.':'Check your microphone and try again.')
    }
  }
  return dispose
}
