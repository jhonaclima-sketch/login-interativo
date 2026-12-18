
(function(){
  "use strict";
  var THEMES = [
    {name:"Violeta",       a:"#8b5cf6", b:"#ec4899", glow:"rgba(139,92,246,.55)"},
    {name:"Azul oceano",   a:"#0ea5e9", b:"#2563eb", glow:"rgba(14,165,233,.55)"},
    {name:"Verde menta",   a:"#10b981", b:"#14b8a6", glow:"rgba(16,185,129,.55)"},
    {name:"Pôr do sol",    a:"#f97316", b:"#ef4444", glow:"rgba(249,115,22,.55)"},
    {name:"Rosa chiclete", a:"#ec4899", b:"#f43f5e", glow:"rgba(236,72,153,.55)"},
    {name:"Dourado",       a:"#f59e0b", b:"#eab308", glow:"rgba(245,158,11,.55)"},
    {name:"Ciano neon",    a:"#06b6d4", b:"#8b5cf6", glow:"rgba(6,182,212,.55)"}
  ];
  var $ = function(id){ return document.getElementById(id); };
  var root = document.documentElement, body = document.body;
  var card = $("card"), form = $("form"), cover = $("cover");
  var cord = $("cord"), handle = $("handle"), zone = $("cordZone");
  var dotsBox = $("dots"), themeLabel = $("themeLabel"), pullCountEl = $("pullCount");
  var msg = $("msg");

  var themeIdx = 0, pulls = 0, isOpen = false, signup = false;
  var baseCord = window.innerWidth <= 560 ? 112 : 150;

  THEMES.forEach(function(t,i){
    var d = document.createElement("i");
    d.style.background = "linear-gradient(135deg,"+t.a+","+t.b+")";
    d.style.color = t.a;
    if(i===0) d.className = "on";
    dotsBox.appendChild(d);
  });

  function applyTheme(i){
    themeIdx = ((i % THEMES.length) + THEMES.length) % THEMES.length;
    var t = THEMES[themeIdx];
    root.style.setProperty("--accent", t.a);
    root.style.setProperty("--accent2", t.b);
    root.style.setProperty("--glow", t.glow);
    themeLabel.textContent = "Tema: " + t.name;
    Array.prototype.forEach.call(dotsBox.children, function(d,j){
      d.className = j === themeIdx ? "on" : "";
    });
  }

  /* ---------- som de clique (WebAudio) ---------- */
  var audioCtx = null;
  function clickSound(){
    try{
      if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if(audioCtx.state === "suspended") audioCtx.resume();
      var t = audioCtx.currentTime;
      var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + 0.13);
    }catch(e){}
  }

  /* ---------- partículas ---------- */
  function burst(){
    var r = handle.getBoundingClientRect();
    var cx = r.left + r.width/2, cy = r.top + r.height/2;
    var t = THEMES[themeIdx];
    for(var i=0;i<16;i++){
      var p = document.createElement("span");
      p.className = "particle";
      p.style.background = i % 2 ? t.a : t.b;
      p.style.left = cx + "px"; p.style.top = cy + "px";
      document.body.appendChild(p);
      var ang = (Math.PI*2*i)/16 + Math.random()*0.4;
      var dist = 55 + Math.random()*75;
      p.animate([
        {transform:"translate(-50%,-50%) scale(1)", opacity:1},
        {transform:"translate(calc(-50% + "+(Math.cos(ang)*dist)+"px), calc(-50% + "+(Math.sin(ang)*dist+34)+"px)) scale(0)", opacity:0}
      ], {duration:650+Math.random()*350, easing:"cubic-bezier(.2,.8,.3,1)"}).onfinish = (function(el){
        return function(){ el.remove(); };
      })(p);
    }
  }

  /* ---------- ação da puxada ---------- */
  function doPull(){
    pulls++;
    pullCountEl.textContent = "Puxadas: " + pulls;
    clickSound();
    if(!isOpen){
      isOpen = true;
      body.classList.add("open");
      form.setAttribute("aria-hidden","false");
      cover.setAttribute("aria-hidden","true");
      $("hint").textContent = "Login aberto! Puxe a corda de novo para virar o card e trocar a cor do tema. 🎨";
      setTimeout(function(){ $("email").focus({preventScroll:true}); }, 650);
    } else {
      applyTheme(themeIdx + 1);
      card.classList.remove("flip"); void card.offsetWidth; card.classList.add("flip");
    }
    burst();
  }

  /* ---------- física da corda ---------- */
  var pullY = 0, sway = 0, dragging = false, startY = 0, startX = 0, moved = 0;
  var springId = null, autoId = null;
  var THRESHOLD = 62, MAXPULL = 150;

  function renderCord(){
    cord.style.height = Math.max(46, baseCord + pullY) + "px";
    cord.style.transform = "rotate(" + sway + "deg)";
    handle.style.transform = "translateY(" + 0 + "px) rotate(" + (sway*1.4) + "deg)";
    var stretch = 1 + Math.max(0, pullY) / 900;
    handle.querySelector(".ring").style.transform = "scale(" + stretch + ")";
  }
  function springBack(trigger){
    cancelAnimationFrame(springId);
    var vel = 0, pos = pullY;
    var step = function(){
      var force = -0.14 * pos;           /* mola */
      vel = (vel + force) * 0.82;        /* amortecimento */
      pos += vel;
      pullY = pos;
      sway *= 0.9;
      renderCord();
      if(Math.abs(pos) > 0.6 || Math.abs(vel) > 0.6){
        springId = requestAnimationFrame(step);
      } else {
        pullY = 0; sway = 0; renderCord();
      }
    };
    if(trigger) doPull();
    springId = requestAnimationFrame(step);
  }
  function autoPull(){
    if(dragging) return;
    cancelAnimationFrame(springId); cancelAnimationFrame(autoId);
    var start = null, DUR = 240, target = 112;
    var down = function(ts){
      if(!start) start = ts;
      var k = Math.min(1, (ts - start) / DUR);
      pullY = target * (1 - Math.pow(1-k, 3));
      renderCord();
      if(k < 1) autoId = requestAnimationFrame(down);
      else springBack(true);
    };
    autoId = requestAnimationFrame(down);
  }

  handle.addEventListener("pointerdown", function(e){
    e.preventDefault();
    dragging = true; moved = 0;
    startY = e.clientY; startX = e.clientX;
    cancelAnimationFrame(springId); cancelAnimationFrame(autoId);
    try{ handle.setPointerCapture(e.pointerId); }catch(err){}
  });
  handle.addEventListener("pointermove", function(e){
    if(!dragging) return;
    var dy = e.clientY - startY, dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dy));
    /* resistência elástica depois do limite */
    pullY = dy <= 0 ? dy * 0.35 : (dy <= MAXPULL ? dy : MAXPULL + (dy - MAXPULL) * 0.3);
    sway = Math.max(-9, Math.min(9, dx * 0.06));
    renderCord();
  });
  function endDrag(){
    if(!dragging) return;
    dragging = false;
    if(moved < 8){ autoPull(); return; }       /* toque = puxada automática */
    springBack(pullY >= THRESHOLD);
  }
  handle.addEventListener("pointerup", endDrag);
  handle.addEventListener("pointercancel", endDrag);
  handle.addEventListener("keydown", function(e){
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); autoPull(); }
  });
  $("pullBtn").addEventListener("click", autoPull);
  window.addEventListener("resize", function(){
    baseCord = window.innerWidth <= 560 ? 112 : 150;
    if(!dragging){ pullY = 0; renderCord(); }
  });
  renderCord();

  /* ---------- mostrar / ocultar senha ---------- */
  var pass = $("password"), eye = $("eye");
  eye.addEventListener("click", function(){
    var show = pass.type === "password";
    pass.type = show ? "text" : "password";
    $("eyeOpen").style.display = show ? "none" : "";
    $("eyeClosed").style.display = show ? "" : "none";
    eye.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
    eye.setAttribute("aria-pressed", String(show));
    pass.focus();
  });

  /* ---------- validação + envio (exemplo) ---------- */
  function setInvalid(fieldId, bad){
    $(fieldId).classList.toggle("invalid", bad);
    $(fieldId).querySelector(".input").classList.toggle("invalid", bad);
    return !bad;
  }
  function validEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }
  function showMsg(text, kind){
    msg.textContent = text;
    msg.className = "msg show " + kind;
  }
  ["email","password","name"].forEach(function(id){
    $(id).addEventListener("input", function(){
      setInvalid(id === "email" ? "emailField" : id === "password" ? "passField" : "nameField", false);
    });
  });

  form.addEventListener("submit", function(e){
    e.preventDefault();
    var ok = true;
    if(signup) ok = setInvalid("nameField", $("name").value.trim().length < 2) && ok;
    ok = setInvalid("emailField", !validEmail($("email").value)) && ok;
    ok = setInvalid("passField", pass.value.length < 6) && ok;
    if(!ok){
      msg.className = "msg";
      card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
      return;
    }
    var btn = $("submit");
    btn.disabled = true; btn.classList.add("loading");
    $("submitText").textContent = signup ? "Criando conta…" : "Entrando…";
    msg.className = "msg";
    setTimeout(function(){
      btn.disabled = false; btn.classList.remove("loading");
      $("submitText").textContent = signup ? "Criar conta" : "Entrar";
      var first = signup ? $("name").value.trim().split(" ")[0] : "";
      showMsg(signup
        ? "🎉 Conta criada com sucesso, " + first + "! (Exemplo — nenhum dado foi enviado.)"
        : "✅ Login realizado com sucesso! Bem-vindo(a) de volta. (Exemplo — nenhum dado foi enviado.)",
        "ok");
      burst();
    }, 950);
  });

  $("forgot").addEventListener("click", function(){
    if(validEmail($("email").value)){
      setInvalid("emailField", false);
      showMsg("📩 Enviamos um link de recuperação para " + $("email").value.trim() + ". (Exemplo — nenhum e-mail foi enviado.)", "info");
    } else {
      setInvalid("emailField", true);
      showMsg("Digite seu e-mail acima primeiro, depois toque em “Esqueci a senha”.", "info");
      $("email").focus();
    }
  });

  document.querySelectorAll("[data-social]").forEach(function(b){
    b.addEventListener("click", function(){
      showMsg("🔐 Login com " + b.getAttribute("data-social") + " é só um exemplo nesta página — nenhum dado foi enviado.", "info");
    });
  });

  /* ---------- alternar login / criar conta ---------- */
  $("switchMode").addEventListener("click", function(){
    signup = !signup;
    body.classList.toggle("signup", signup);
    $("title").textContent = signup ? "Criar sua conta" : "Bem-vindo de volta";
    $("subtitle").textContent = signup
      ? "Preencha nome, e-mail e uma senha com pelo menos 6 caracteres."
      : "Entre com seu e-mail e senha para continuar. A cada puxada na corda, o tema muda de cor. 🎨";
    $("submitText").textContent = signup ? "Criar conta" : "Entrar";
    $("switchText").textContent = signup ? "Já tem conta?" : "Ainda não tem conta?";
    $("switchMode").textContent = signup ? "Entrar" : "Criar conta";
    $("rowOptions").style.display = signup ? "none" : "";
    pass.setAttribute("autocomplete", signup ? "new-password" : "current-password");
    msg.className = "msg";
    (signup ? $("name") : $("email")).focus({preventScroll:true});
  });
})();
