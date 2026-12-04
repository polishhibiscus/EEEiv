export class BottomSheet {
  constructor(element) {
    this.el=element;
    this.workspace=element.parentElement;
    this.handle=element.querySelector('.iv-sheet-handle-zone');
    this.body=element.querySelector('.iv-sheet-body');
    this.mobile=matchMedia('(max-width:768px)');
    const sync=()=>this.snapTo(this.state || 'peek');
    new ResizeObserver(sync).observe(this.workspace);
    this.mobile.addEventListener('change',sync);
    this.snapTo('peek');

    let drag=null, moved=false;
    this.handle.onpointerdown=event=>{
      moved=false;
      drag={y:event.clientY,height:this.el.offsetHeight};
      this.handle.setPointerCapture(event.pointerId);
      this.el.classList.add('is-dragging');
    };
    this.handle.onpointermove=event=>{
      if(!drag)return;
      const delta=drag.y-event.clientY;
      moved ||= Math.abs(delta)>5;
      const {peek,full}=this.heights();
      this.setHeight(Math.max(peek,Math.min(full,drag.height+delta)));
    };
    const finish=()=>{
      if(!drag)return;
      drag=null;this.el.classList.remove('is-dragging');
      if(moved){
        const height=this.el.offsetHeight;
        const snaps=Object.entries(this.heights()).sort((a,b)=>Math.abs(a[1]-height)-Math.abs(b[1]-height));
        this.snapTo(snaps[0][0]);
      }else this.snapTo(this.state);
    };
    this.handle.onpointerup=this.handle.onpointercancel=finish;
    this.handle.onclick=()=>{if(!moved)this.snapTo(this.state==='full'?'peek':'full');moved=false;};
  }
  heights(){
    const toolbar=this.workspace.querySelector('.map-floating-bar');
    const bottom=this.mobile.matches ? parseFloat(getComputedStyle(this.el).bottom) || 0 : 0;
    const available=this.workspace.clientHeight-bottom;
    const top=this.mobile.matches ? toolbar.offsetTop+toolbar.offsetHeight+8 : 8;
    const peek=44;
    const full=Math.max(peek,available-top);
    return {peek,mid:Math.min(full,Math.max(208,available*.48)),full};
  }
  setHeight(height){this.workspace.style.setProperty('--sheet-height',height+'px');}
  snapTo(state){
    this.state=state;
    this.el.dataset.sheetState=state;
    this.setHeight(this.heights()[state]);
    const collapsed=this.mobile.matches && state==='peek';
    this.body.inert=collapsed;
    this.handle.setAttribute('aria-expanded',String(!collapsed));
    document.getElementById('show-map').hidden=state==='peek';
    const listOpen=state==='full' && this.el.dataset.sheetView==='list';
    document.getElementById('list-legs').setAttribute('aria-expanded',String(listOpen));
    document.getElementById('read-leg').hidden=this.el.dataset.hasSelection!=='true' || (state==='full' && this.el.dataset.sheetView==='detail');
    if(listOpen)this.body.scrollTop=0;
  }
}
