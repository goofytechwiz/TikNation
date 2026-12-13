/* TikNation HoloVision — isolated launch controller */
(function(){
  function init(){
    const open=document.getElementById("holovision-open");
    const dialog=document.getElementById("holovision-dialog");
    const close=document.getElementById("holovision-close");
    const stage=document.getElementById("holo-stage");
    const activate=document.getElementById("holovision-activate");
    const sound=document.getElementById("holovision-sound");
    if(!open||!dialog||!close||!stage||!activate||!sound){
      console.error("TikNation HoloVision: required interface element missing.");
      return;
    }
    let soundEnabled=false;
    let audioContext=null;
    function launch(){
      try{
        if(typeof dialog.showModal==="function") dialog.showModal();
        else dialog.setAttribute("open","");
        stage.classList.add("projecting");
        activate.textContent="↻ Replay projection";
      }catch(error){
        dialog.setAttribute("open","");
        dialog.style.display="block";
        console.error("HoloVision dialog fallback:",error);
      }
    }
    function playTheme(){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      audioContext=audioContext||new Audio();
      if(audioContext.state==="suspended")audioContext.resume();
      const notes=[523.25,659.25,783.99,1046.5,783.99,987.77,1046.5];
      const start=audioContext.currentTime+.04;
      notes.forEach((frequency,index)=>{
        const oscillator=audioContext.createOscillator();
        const gain=audioContext.createGain();
        oscillator.type=index%3===0?"sine":"triangle";
        oscillator.frequency.setValueAtTime(frequency,start+index*.19);
        gain.gain.setValueAtTime(.0001,start+index*.19);
        gain.gain.exponentialRampToValueAtTime(.055,start+index*.19+.035);
        gain.gain.exponentialRampToValueAtTime(.0001,start+index*.19+.23);
        oscillator.connect(gain);gain.connect(audioContext.destination);
        oscillator.start(start+index*.19);oscillator.stop(start+index*.19+.25);
      });
    }
    open.addEventListener("click",launch);
    close.addEventListener("click",()=>{if(dialog.open&&dialog.close)dialog.close();else{dialog.removeAttribute("open");dialog.style.display="";}});
    dialog.addEventListener("click",event=>{if(event.target===dialog&&dialog.close)dialog.close();});
    activate.addEventListener("click",()=>{
      stage.classList.remove("projecting");void stage.offsetWidth;stage.classList.add("projecting");
      activate.textContent="↻ Replay projection";
      if(soundEnabled)playTheme();
    });
    sound.addEventListener("click",()=>{
      soundEnabled=!soundEnabled;
      sound.setAttribute("aria-pressed",String(soundEnabled));
      sound.textContent=soundEnabled?"♫ Sound: On":"♫ Sound: Off";
      if(soundEnabled)playTheme();
    });
    dialog.addEventListener("close",()=>stage.classList.remove("projecting"));
    console.info("TikNation HoloVision ready.");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
