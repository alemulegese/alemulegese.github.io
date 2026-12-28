"use strict";
(() => {
  const $ = (selector, node = document) => node.querySelector(selector);
  const $$ = (selector, node = document) => [...node.querySelectorAll(selector)];
  const setPressed = (options, active) => options.forEach(el => el.setAttribute("aria-pressed", String(el === active)));
  const moveTo = (el) => {
    el.scrollIntoView({block:"start",behavior:"instant"});
    el.focus({preventScroll:true});
  };
  const menu = $("#menu");
  const nav = $("#links");
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  }
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", e => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener("focusin", e => {
    if (!e.target.closest(".header")) setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  const links = $$("a",nav).filter(el => el.hash && el.pathname === location.pathname && $(el.hash)).map(el => [el,$(el.hash)]);
  const contents = $$(".contents a").filter(el=>el.getAttribute("href").startsWith("#")).map(el=>[el,$(el.hash)]);
  function highlight(entries,selected) {
    for (const [link] of entries) {
      if (link === selected?.[0]) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
  }
  let scrollRequested = false;
  function locationUpdate() {
    scrollRequested = false;
    const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    let current = bottom ? links[links.length - 1] : null;
    if (!bottom) {
      for (const link of links) if (link[1].getBoundingClientRect().top < 135) current = link;
    }
    highlight(links,current);
    if (contents.length) {
      let story = contents[0];
      for (const item of contents) if (item[1]?.getBoundingClientRect().top <= 154) story=item;
      highlight(contents,story);
    }
  }
  window.addEventListener("scroll", () => {
    if (!scrollRequested) requestAnimationFrame(locationUpdate);
    scrollRequested = true;
  },{passive:true});
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1130) setMenu(false);
    locationUpdate();
  });
  function matchProject() {
    if (!document.body.classList.contains("front")) return;
    const shortcuts = {"#journals":"#publications", "#conferences":"#publications", "#preprints":"#publications"};
    const target=shortcuts[location.hash];
    if (target) requestAnimationFrame(()=>$(target).scrollIntoView({behavior:"instant"}));
  }
  window.addEventListener("pageshow",matchProject);
  if(location.hash==="#deck-deterioration" && $(".core-evidence")) $(".core-evidence").open=true;
  const details = $$(".themes details");
  for (const el of details) el.addEventListener("toggle", () => {
    if (el.open) details.forEach(other => { if (other !== el) other.open = false; });
  });

  if ($("#paper-list")) {
  // A single record per article or conference contribution, in publication order.
  const pubButtons = $$("[data-pubs]");
  const lists = $$(".pub-set");
  for(const button of pubButtons) {
    const list = document.getElementById(button.dataset.pubs);
    $("span",button).textContent = $$(".article",list).length;
  }
  const morePubs = $("#pub-more");
  const years = $("#year");
  let pubSection, allPubs = false;
  function renderPubs(){
    const rows = $$(".article",pubSection);
    const items = rows.filter(row => !years.value || $("time",row).textContent === years.value);
    rows.forEach(row => { row.hidden = true; });
    items.slice(0, allPubs ? items.length : 4).forEach(row => { row.hidden = false; });
    morePubs.hidden = items.length <= 4;
    morePubs.setAttribute("aria-expanded",String(allPubs));
    const entryType={journals:"journal articles", conferences:"conference entries", preprints:"preprints"}[pubSection.id];
    morePubs.textContent = allPubs ? "Show fewer" : "Show all " + items.length + " " + entryType;
    $("#pub-status").textContent = "Showing " + (allPubs ? items.length : Math.min(items.length,4)) + " of " + items.length + " entries in " + $(".nojs-title",pubSection).textContent + ".";
  }
  function choosePublications(button) {
    setPressed(pubButtons,button);
    pubSection = document.getElementById(button.dataset.pubs);
    lists.forEach(list => { list.hidden = list !== pubSection; });
    const newYears = new Set($$("time",pubSection).map(t => t.textContent));
    years.replaceChildren(new Option("All years",""));
    for (const year of newYears) years.add(new Option(year,year));
    years.parentElement.hidden = newYears.size < 2;
    allPubs = false;
    renderPubs();
  }
  for (const button of pubButtons) button.addEventListener("click", () => choosePublications(button));
  years.addEventListener("change", () => { allPubs = false; renderPubs(); });
  morePubs.addEventListener("click",() => {
    allPubs = !allPubs;
    const next = $$(".article",pubSection)[4]?.querySelector("a");
    renderPubs();
    if (!allPubs) moveTo($("[data-pubs][aria-pressed=true]"));
    else if (next) next.focus({preventScroll:true});
  });
  function matchAnchor(){
    const tab = pubButtons.find(b => "#" + b.dataset.pubs === location.hash);
    if (tab) {
      choosePublications(tab);
      requestAnimationFrame(() => $("#publications").scrollIntoView({behavior:"instant"}));
    }
  }
  choosePublications(pubButtons[0]);
  matchAnchor();
  window.addEventListener("hashchange",matchAnchor);

  // Theses remain in the document when JavaScript is disabled.
  const groups = $$(".adv-group");
  const roleButtons = $$("[data-advising]");
  const search = $("#students-query");
  const moreStudents = $("#student-more");
  const status = $("#student-status");
  const normalize = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
  const records = $$("[data-role]").map(row => ({row,role:row.dataset.role,key:normalize($$("strong,time,.stu-topic",row).map(el=>el.textContent).join(" "))}));
  for (const btn of roleButtons) {
    $("span",btn).textContent=records.filter(r=>btn.dataset.advising==="all"||r.role===btn.dataset.advising).length;
  }
  let role = "all", allStudents = false;
  function renderStudents(){
    const query = normalize(search.value);
    const words = query.split(/\s+/);
    const result = records.filter(r => (role === "all" || r.role === role) && words.every(word=>r.key.includes(word)));
    const count = result.length;
    const limit = query || allStudents ? count : 5;
    records.forEach(r=>{ r.row.hidden = true; });
    result.slice(0,limit).forEach(r=>{ r.row.hidden = false; });
    for (const group of groups) group.hidden = !$(".student-list li:not([hidden])",group);
    status.classList.toggle("sr-only",count > 0);
    status.textContent = count ? "Showing " + Math.min(count,limit) + " of " + count + (count===1 ? " student." : " students.") : "No matching theses. Try a different name, keyword, year, or advising role.";
    moreStudents.hidden = count <= 5 || Boolean(query);
    moreStudents.textContent = allStudents ? "Show fewer students" : "Show all " + count + " students";
    moreStudents.setAttribute("aria-expanded",String(allStudents));
  }
  roleButtons.forEach(button => button.addEventListener("click", () => {
    setPressed(roleButtons,button);
    role = button.dataset.advising;
    allStudents = false;
    renderStudents();
  }));
  search.addEventListener("input",() => { allStudents = false;renderStudents(); });
  moreStudents.addEventListener("click",() => {
    allStudents = !allStudents;
    renderStudents();
    if (!allStudents) moveTo($("[data-advising][aria-pressed=true]"));
    else {
      const firstNew = $$(".student-list li:not([hidden])")[5];
      if (firstNew) {
        firstNew.tabIndex = -1;
        firstNew.focus({preventScroll:true});
      }
    }
  });
  renderStudents();

  }
  const gallery = $("#photos");
  const hasDialogs = typeof gallery?.showModal === "function";
  for (const dialog of [gallery].filter(Boolean)) {
    $(".close",dialog).addEventListener("click",() => dialog.close());
    dialog.addEventListener("click",event => {
      if(event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if(event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) dialog.close();
    });
  }
  if (gallery) {
  const small = $("#photo"), large = $("#large"), expand = $("#expand-photo");
  const smallOptions = $$(".gallery .thumbs a");
  const photoOptions = $("#photo-options");
  smallOptions.forEach(item=>photoOptions.append(item.cloneNode(true)));
  const largeOptions = $$("a",photoOptions);
  let photoIndex = 0;
  function choosePhoto(index) {
    photoIndex = (index+smallOptions.length)%smallOptions.length;
    const selected = smallOptions[photoIndex];
    for (const options of [largeOptions,smallOptions]) options.forEach((item,i) => {
      if (i === photoIndex) item.setAttribute("aria-current","true");
      else item.removeAttribute("aria-current");
    });
    for (const img of [small,large]){
      img.src = selected.href;
      img.alt = $("img",selected).alt;
    }
    expand.href = selected.href;
    $("#caption").textContent = selected.dataset.cap;
    $("#photo-caption").textContent = selected.dataset.cap + " · Canary Creek Bridge, Lewes, Delaware";
  }
  for(const options of [largeOptions,smallOptions]) options.forEach((item,i) => {
    item.addEventListener("click",e => { e.preventDefault();choosePhoto(i); });
    item.setAttribute("aria-label",item.dataset.cap);
  });
  if(hasDialogs) expand.addEventListener("click",e=>{e.preventDefault();choosePhoto(photoIndex);gallery.showModal();});
  gallery.addEventListener("keydown",e=>{
    if(e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();choosePhoto(photoIndex+(e.key==="ArrowRight" ? 1 : -1));
      largeOptions[photoIndex].focus({preventScroll:true});
    }
  });

  }
  // Wave impact, with a single clock for all 51 steps in the three original Abaqus exports.
  const sim = $("#simulations");
  if (sim) {
    const player = $(".player",sim), bar = $("#seek",player), toggle = $("#play",player);
    const simimage = $("#simimage"), second = $("#compareimage"), stage = $(".stage",player);
    const viewButtons = $$("[data-view]",player), labButtons = $$("[data-lab]",sim);
    const readout = $("#frame"), caption = $("#video-desc"), speed = $("#speed"), fs = $("#fullscreen");
    // The exported frame index refers to the same solution time across views.
    const descriptions = {
      bridge:"The 3D view shows the wave moving between the piers and below the deck.",
      side:"Watch the water surface relative to the pier cap and the underside of the girders.",
      fraction:"The EVF_VOID contours track the transition between water and void at the free surface.",
      compare:"The 3D view and void fraction contours show the same simulation frame."
    };
    const clips = new Map();
    let view = "bridge", frame = 27, running = false, busy = false, step = 1, clock = 0, epoch = 0, playingFirst = true;
    const keys = () => view==="compare" ? ["bridge","fraction"] : [view];
    function preload(name){
      if(!clips.has(name)){
        // Loading original frames as a script works from an extracted local folder.
        const request=new Promise((resolve,reject)=>{
          const block=document.createElement("script");
          block.src="media/"+name+"-frames.js";
          block.onload=()=>{ block.remove(); resolve(window.siteFrames[name]); };
          block.onerror=()=>{ block.remove(); reject(Error("Missing frames")); };
          document.head.appendChild(block);
        }).then(values=>{
          if (values.length!==51) throw Error("Incomplete sequence");
          return values.map(value => "data:image/webp;base64,"+value);
        }).catch(err=>{ clips.delete(name); throw err; });
        clips.set(name,request);
      }
      return clips.get(name);
    }
    const clipLink = $("#clip");
    let source = null;
    function draw(){
      if(source){
        simimage.src = source[0][frame];
        if(source[1]) second.src = source[1][frame];
        second.hidden = !source[1];
        stage.classList.toggle("split",!!source[1]);
      }
      bar.value = String(frame);
      readout.textContent = "Frame " + frame + " / 50";
      bar.setAttribute("aria-valuetext",readout.textContent);
    }
    function setBusy(val){
      busy=val;
      player.setAttribute("aria-busy",String(val));
    }
    function controls(){
      toggle.classList.toggle("running",running);
      toggle.setAttribute("aria-label",running ? "Pause simulation":"Play simulation");
      toggle.title = toggle.getAttribute("aria-label");
    }
    function halt(){
      running=false;
      window.clearTimeout(clock);
      controls();
    }
    function advance(){
      window.clearTimeout(clock);
      if(!running || busy || !source) return;
      const fps=view==="side" || view==="fraction" ? 7:6;
      clock=window.setTimeout(()=>{
        frame=(frame+1)%51;
        draw();
        advance();
      },1000/(fps*step));
    }
    async function prepare(){
      const ticket=++epoch;
      source=null;
      setBusy(true);
      caption.textContent="Loading the selected view…";
      try {
        const seq=await Promise.all(keys().map(preload));
        if(ticket!==epoch) return;
        source=seq;
        setBusy(false);
        caption.textContent=descriptions[view];
        simimage.alt=view==="compare" ? descriptions.bridge : descriptions[view];
        draw();
        advance();
      } catch(error) {
        if(ticket!==epoch)return;
        setBusy(false);halt();
        caption.textContent="The animation could not load. Open the original MP4 or press play to retry.";
      }
    }
    function playPause(){
      if(running){halt();return;}
      if(playingFirst){frame=0;playingFirst=false;}
      running=true;controls();
      if(source){draw();advance();}
      else if(!busy)prepare();
    }
    function seek(n){
      halt(); playingFirst=false;
      frame=Math.max(0,Math.min(50,n));
      draw();
      if(!source&&!busy)prepare();
    }
    // The two original pier figures are also accessible without JavaScript.
    const pierButtons=$$(".pier-viewer [aria-controls]");
    function selectPier(btn){
      setPressed(pierButtons,btn);
      pierButtons.forEach(x=>{document.getElementById(x.getAttribute("aria-controls")).hidden=x!==btn;});
    }
    pierButtons.forEach(btn=>btn.addEventListener("click",()=>selectPier(btn)));
    selectPier(pierButtons[0]);
    const checks=$("#validation",sim);
    const views=$$("[data-test-view]",checks);
    const videos=$$("video",checks);
    const cases=$$(".study-case",checks);
    const labAnchors=["#validation","#wave-validation", ...cases.map(c=>"#"+c.id)];
    const pauseFilms=()=>videos.forEach(v=>v.pause());
    function showTest(selected) {
      setPressed(views,selected);
      views.forEach(btn=>{
        const target=document.getElementById(btn.getAttribute("aria-controls"));
        target.hidden=selected!==btn;
        if(target.hidden) $("video",target)?.pause();
      });
    }
    views.forEach(btn=>btn.addEventListener("click",()=>showTest(btn)));
    showTest(views[0]);
    $(".show-plots").addEventListener("click",e=>{
      if(e.shiftKey||e.ctrlKey||e.metaKey||e.altKey)return;
      e.preventDefault();
      showTest(views[2]);
      views[2].focus({preventScroll:true});
      $(".test-player").scrollIntoView({block:"nearest",behavior:"instant"});
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseFilms()});
    if("IntersectionObserver" in window) {
      const viewMonitor=new IntersectionObserver(entries=>{
        for(const e of entries)if(!e.isIntersecting&&!document.fullscreenElement&&!e.target.webkitDisplayingFullscreen)e.target.pause();
      });
      videos.forEach(v=>viewMonitor.observe(v));
    }
    function chooseLab(name){
      const validate=name==="validation";
      if(validate)halt();else pauseFilms();
      $("#simulation").hidden=validate;
      checks.hidden=!validate;
      setPressed(labButtons,labButtons.find(b=>b.dataset.lab===name));
    }
    labButtons.forEach(b=>b.addEventListener("click",()=>{
      chooseLab(b.dataset.lab);
      history.replaceState(null,"",b.dataset.lab==="validation" ? "#validation":"#simulations");
    }));
    function anchorLab(){
      if(location.hash==="#deck-deterioration"){
        location.replace("research/index.html#deck-deterioration");
        return;
      }
      const id=location.hash;
      if(labAnchors.includes(id)||id==="#simulations"){
        chooseLab(id==="#simulations"?"simulation":"validation");
        const record=cases.find(c=>"#"+c.id===id);
        if(record)record.open=true;
        requestAnimationFrame(()=>(record||sim).scrollIntoView({block:"start",behavior:"instant"}));
      }
    }
    chooseLab(labAnchors.includes(location.hash)?"validation":"simulation");
    window.addEventListener("hashchange",anchorLab);
    window.addEventListener("pageshow",anchorLab);
    $$('a[href="#simulations"]').forEach(link=>link.addEventListener("click",()=>chooseLab("simulation")));
    viewButtons.forEach(b=>b.addEventListener("click",()=>{
      if(view===b.dataset.view&&source)return;
      view=b.dataset.view;
      setPressed(viewButtons,b);
      clipLink.href="media/"+keys()[0]+".mp4";
      clipLink.textContent=view==="compare"?"3D MP4":"Open MP4";
      window.clearTimeout(clock);
      prepare();
    }));
    toggle.addEventListener("click",playPause);
    stage.addEventListener("click",playPause);
    $("#previous").addEventListener("click",()=>seek(frame-1));
    $("#next").addEventListener("click",()=>seek(frame+1));
    bar.addEventListener("input",()=>seek(Number(bar.value)));
    speed.addEventListener("click",()=>{
      step=step===1?0.5:1;
      speed.textContent=step+"×";
      speed.setAttribute("aria-pressed",String(step===0.5));
      advance();
    });
    function fullState(){
      const big=document.fullscreenElement===player || player.classList.contains("wide-screen");
      fs.setAttribute("aria-label",big?"Exit full screen":"Full screen");
      fs.setAttribute("aria-pressed",String(big));
      fs.title=fs.getAttribute("aria-label");
    }
    function resetFull(){
      player.classList.remove("wide-screen");
      document.body.classList.remove("no-scroll");
      fullState();
    }
    fs.addEventListener("click",async()=>{
      if (document.fullscreenElement===player){await document.exitFullscreen();return;}
      if (player.classList.contains("wide-screen")){resetFull();return;}
      if (document.fullscreenEnabled && player.requestFullscreen){
        try{await player.requestFullscreen();return;}catch{/* A fixed player also works in embedded previews. */}
      }
      player.classList.add("wide-screen");
      document.body.classList.add("no-scroll");fullState();
    });
    document.addEventListener("fullscreenchange",fullState);
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape" && player.classList.contains("wide-screen")) resetFull();
      if(!player.contains(e.target) || e.target===bar || e.altKey || e.ctrlKey || e.metaKey)return;
      if(e.key==="ArrowRight" || e.key==="ArrowLeft"){e.preventDefault();seek(frame+(e.key==="ArrowLeft"?-1:1));}
      if(e.key.toLowerCase()==="k"){e.preventDefault();playPause();}
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden)halt();});
    if("IntersectionObserver" in window){
      const watcher=new IntersectionObserver(items=>{
        if(!items[0].isIntersecting&&!document.fullscreenElement&&!player.classList.contains("wide-screen"))halt();
      });
      watcher.observe(player);
    }
    controls();
  }

  document.documentElement.classList.add("js");
  locationUpdate();
})();
