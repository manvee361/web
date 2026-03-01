import React, { useRef, useState, useEffect } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

function App(){
  const [dark, setDark] = useState(false)
  const [entries, setEntries] = useState([])
  const editorRef = useRef(null)
  const [imageSrc, setImageSrc] = useState(null)
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const [selectedPoint, setSelectedPoint] = useState(null)
  const [imgScale, setImgScale] = useState(1)
  const [imageNote, setImageNote] = useState('')
  const [drawMode, setDrawMode] = useState(null)
  const [drawColor, setDrawColor] = useState('#FF0000')
  const [isDrawing, setIsDrawing] = useState(false)
  const [startPos, setStartPos] = useState(null)
  const [shapes, setShapes] = useState([])
  const [pixelInfo, setPixelInfo] = useState(null)
  
  // New state for missing features
  const [history, setHistory] = useState([''])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [wordWrap, setWordWrap] = useState(false)
  const [fontSize, setFontSize] = useState('16px')
  const [fontFamily, setFontFamily] = useState('Segoe UI')
  const [openMenus, setOpenMenus] = useState({})
  const [showHelpDialog, setShowHelpDialog] = useState(false)
  const [showAboutDialog, setShowAboutDialog] = useState(false)
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false)
  const [selectedShape, setSelectedShape] = useState(null)
  const [showShapesMenu, setShowShapesMenu] = useState(false)
  const [selectedShapeIndex, setSelectedShapeIndex] = useState(null)
  const [draggingShape, setDraggingShape] = useState(false)
  const [dragStart, setDragStart] = useState(null)
  const [resizingShape, setResizingShape] = useState(false)
  const [resizeStart, setResizeStart] = useState(null)

  // Close all menus when clicking outside
  useEffect(() => {
    function handleDocumentClick(e) {
      const isMenuClick = e.target.closest('.menu-dropdown') || e.target.closest('.dropdown-menu');
      const isShapeClick = e.target.closest('.draw-row');
      if (!isMenuClick) {
        closeAllMenus();
      }
      if (!isShapeClick) {
        setShowShapesMenu(false);
      }
    }
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);

  useEffect(()=>{ 
    loadEntries().catch(err => console.log('Database not available:', err))
  }, [])

  async function loadEntries(){
    try {
      const res = await fetch('http://localhost:3000/api/list')
      if (res.ok) {
        const arr = await res.json()
        setEntries(arr)
      }
    } catch(err) {
      console.log('Could not load entries:', err)
    }
  }

  // History/Undo-Redo functions
  function updateEditorWithHistory(idx) {
    if (editorRef.current && history[idx]) {
      editorRef.current.value = history[idx];
      setHistoryIndex(idx);
    }
  }

  function recordHistory(newText) {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newText);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }

  function undo() {
    if (historyIndex > 0) {
      updateEditorWithHistory(historyIndex - 1);
    }
  }

  function redo() {
    if (historyIndex < history.length - 1) {
      updateEditorWithHistory(historyIndex + 1);
    }
  }

  // Text editing functions
  function cut() {
    if (editorRef.current) {
      document.execCommand('cut');
      recordHistory(editorRef.current.value);
    }
  }

  function copy() {
    if (editorRef.current) {
      document.execCommand('copy');
    }
  }

  function paste() {
    if (editorRef.current) {
      navigator.clipboard.readText().then(text => {
        const start = editorRef.current.selectionStart;
        const end = editorRef.current.selectionEnd;
        const currentText = editorRef.current.value;
        const newText = currentText.substring(0, start) + text + currentText.substring(end);
        editorRef.current.value = newText;
        recordHistory(newText);
      });
    }
  }

  function deleteSelected() {
    if (editorRef.current) {
      const start = editorRef.current.selectionStart;
      const end = editorRef.current.selectionEnd;
      if (start !== end) {
        const currentText = editorRef.current.value;
        const newText = currentText.substring(0, start) + currentText.substring(end);
        editorRef.current.value = newText;
        recordHistory(newText);
      }
    }
  }

  function searchBing() {
    if (editorRef.current) {
      const selected = editorRef.current.value.substring(
        editorRef.current.selectionStart,
        editorRef.current.selectionEnd
      );
      if (selected) {
        window.open(`https://www.bing.com/search?q=${encodeURIComponent(selected)}`, '_blank');
      } else {
        const query = prompt('Search on Bing:');
        if (query) {
          window.open(`https://www.bing.com/search?q=${encodeURIComponent(query)}`, '_blank');
        }
      }
    }
  }

  function newFile(){ 
    if (editorRef.current) {
      editorRef.current.value = '';
      recordHistory('');
    }
  }

  function openFile(){ 
    const f = document.createElement('input'); 
    f.type='file'; 
    f.accept='.txt'; 
    f.onchange = e => { 
      const file = e.target.files[0]; 
      const r=new FileReader(); 
      r.onload=ev=> {
        editorRef.current.value=ev.target.result;
        recordHistory(ev.target.result);
      };
      r.readAsText(file);
    }; 
    f.click(); 
  }

  function exitApp(){ 
    if (confirm('Exit application?')) {
      window.close();
    }
  }

  function handleImage(e){ 
    const f = e.target.files[0]; 
    if(!f) return; 
    const r=new FileReader(); 
    r.onload=ev=>setImageSrc(ev.target.result); 
    r.readAsDataURL(f); 
  }

  useEffect(()=>{ drawImage() }, [imageSrc, imgScale])

  function drawImage(){ 
    const canvas = canvasRef.current; 
    const ctx = canvas?.getContext('2d'); 
    const overlay = overlayRef.current; 
    if(!canvas||!ctx) return; 
    const rect = canvas.getBoundingClientRect(); 
    canvas.width = rect.width; 
    canvas.height = rect.height; 
    overlay.width = rect.width; 
    overlay.height = rect.height; 
    ctx.clearRect(0,0,canvas.width,canvas.height); 
    if(!imageSrc) return; 
    const img = new Image(); 
    img.onload = ()=>{ 
      const scale = Math.min(canvas.width/img.width, canvas.height/img.height) * imgScale; 
      const w = img.width*scale, h = img.height*scale; 
      const x=(canvas.width-w)/2, y=(canvas.height-h)/2; 
      ctx.drawImage(img,x,y,w,h); 
      redrawShapes(); 
    }; 
    img.src=imageSrc 
  }

  function redrawShapes(){
    const overlay = overlayRef.current;
    if(!overlay) return;
    const octx = overlay.getContext('2d');
    octx.clearRect(0, 0, overlay.width, overlay.height);
    shapes.forEach((shape, idx) => {
      const isSelected = idx === selectedShapeIndex;
      octx.strokeStyle = shape.color || '#FF0000';
      octx.fillStyle = shape.color || '#FF0000';
      octx.lineWidth = 2;
      if (shape.type === 'rectangle') {
        octx.strokeRect(shape.x1, shape.y1, shape.x2 - shape.x1, shape.y2 - shape.y1);
        if(isSelected){
          // draw handles
          octx.strokeStyle = '#000';
          octx.lineWidth = 1;
          octx.strokeRect(shape.x1, shape.y1, shape.x2 - shape.x1, shape.y2 - shape.y1);
          // delete cross
          octx.beginPath();
          octx.moveTo(shape.x2-10, shape.y1+10);
          octx.lineTo(shape.x2-4, shape.y1+16);
          octx.moveTo(shape.x2-4, shape.y1+10);
          octx.lineTo(shape.x2-10, shape.y1+16);
          octx.stroke();
          // resize square bottom-right
          octx.fillStyle='#000';
          octx.fillRect(shape.x2-8, shape.y2-8, 8, 8);
        }
      } else if (shape.type === 'triangle') {
        octx.beginPath();
        octx.moveTo(shape.x1, shape.y1);
        octx.lineTo(shape.x2, shape.y2);
        octx.lineTo(shape.x3, shape.y3);
        octx.closePath();
        octx.stroke();
        if(isSelected){
          // draw bounding box and delete handle
          const minx = Math.min(shape.x1, shape.x2, shape.x3);
          const maxx = Math.max(shape.x1, shape.x2, shape.x3);
          const miny = Math.min(shape.y1, shape.y2, shape.y3);
          const maxy = Math.max(shape.y1, shape.y2, shape.y3);
          octx.strokeStyle='#000'; octx.lineWidth=1;
          octx.strokeRect(minx, miny, maxx-minx, maxy-miny);
          octx.beginPath();
          octx.moveTo(maxx-10, miny+10);
          octx.lineTo(maxx-4, miny+16);
          octx.moveTo(maxx-4, miny+10);
          octx.lineTo(maxx-10, miny+16);
          octx.stroke();
        }
      } else if (shape.type === 'circle') {
        octx.beginPath();
        octx.arc(shape.x, shape.y, shape.r, 0, Math.PI*2);
        octx.stroke();
        if(isSelected){
          octx.strokeStyle='#000'; octx.lineWidth=1;
          octx.beginPath();
          octx.arc(shape.x, shape.y, shape.r+2, 0, Math.PI*2);
          octx.stroke();
          // delete cross at top right of circle
          const cx = shape.x + shape.r/Math.sqrt(2);
          const cy = shape.y - shape.r/Math.sqrt(2);
          octx.beginPath();
          octx.moveTo(cx-6, cy-6); octx.lineTo(cx+6, cy+6);
          octx.moveTo(cx+6, cy-6); octx.lineTo(cx-6, cy+6);
          octx.stroke();
          octx.fillStyle='#000';
          octx.fillRect(shape.x+shape.r-8, shape.y+shape.r-8, 8,8);
        }
      } else if (shape.type === 'line') {
        octx.beginPath();
        octx.moveTo(shape.x1, shape.y1);
        octx.lineTo(shape.x2, shape.y2);
        octx.stroke();
        if(isSelected){
          octx.strokeStyle='#000'; octx.lineWidth=1;
          const minx=Math.min(shape.x1,shape.x2);
          const miny=Math.min(shape.y1,shape.y2);
          const maxx=Math.max(shape.x1,shape.x2);
          const maxy=Math.max(shape.y1,shape.y2);
          octx.strokeRect(minx, miny, maxx-minx, maxy-miny);
          octx.beginPath();
          octx.moveTo(maxx-10, miny+10);
          octx.lineTo(maxx-4, miny+16);
          octx.moveTo(maxx-4, miny+10);
          octx.lineTo(maxx-10, miny+16);
          octx.stroke();
        }
      } else if (shape.type === 'point') {
        const pointColor = shape.color || '#FF0000';
        octx.fillStyle = pointColor;
        octx.globalAlpha = 0.8;
        octx.beginPath();
        octx.arc(shape.x, shape.y, 6, 0, Math.PI*2);
        octx.fill();
        octx.globalAlpha = 1;
        octx.strokeStyle = pointColor;
        octx.lineWidth = 2;
        octx.globalAlpha = 0.5;
        octx.beginPath();
        octx.arc(shape.x, shape.y, 14, 0, Math.PI*2);
        octx.stroke();
        octx.globalAlpha = 1;
      }
    });
  }

  function onCanvasClick(ev){ 
    const canvas = canvasRef.current; 
    const rect = canvas.getBoundingClientRect(); 
    // scale to internal canvas coordinates
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (ev.clientX - rect.left) * scaleX; 
    const y = (ev.clientY - rect.top) * scaleY; 
    // before adding shape decide if click hit delete cross or begin drag
    const hitIndex = shapes.findIndex((s, idx)=> pointInShape(x,y,s));
    if(hitIndex!==-1){
      setSelectedShapeIndex(hitIndex);
      // check cross area
      if(hitOnDeleteCross(x,y,shapes[hitIndex])){
        const remaining = shapes.filter((_,i)=>i!==hitIndex);
        setShapes(remaining); setSelectedShapeIndex(null); redrawShapes(); return;
      }
      // check resize area
      if(hitOnResizeHandle(x,y,shapes[hitIndex])){
        setResizingShape(true); setResizeStart({x,y}); return;
      }
      // else start dragging
      setDraggingShape(true); setDragStart({x,y}); return;
    }
    const ctx = canvas.getContext('2d'); 
    try{ 
      const p = ctx.getImageData(Math.floor(x), Math.floor(y),1,1).data; 
      setPixelInfo({
        r: p[0],
        g: p[1],
        b: p[2],
        a: p[3],
        x: Math.floor(x),
        y: Math.floor(y),
        hex: `#${p[0].toString(16).padStart(2,'0')}${p[1].toString(16).padStart(2,'0')}${p[2].toString(16).padStart(2,'0')}`
      }); 
      setSelectedPoint({x,y});
      // only one shape at a time: keep marker points, remove previous shapes
      let updated = shapes.filter(s => s.type === 'point');
      if (selectedShape) {
        if (selectedShape === 'rectangle') {
          updated.push({type: 'rectangle', x1: x-40, y1: y-30, x2: x+40, y2: y+30, color: drawColor});
        } else if (selectedShape === 'circle') {
          updated.push({type: 'circle', x, y, r: 30, color: drawColor});
        } else if (selectedShape === 'triangle') {
          updated.push({type: 'triangle', x1: x, y1: y-35, x2: x-35, y2: y+25, x3: x+35, y3: y+25, color: drawColor});
        } else if (selectedShape === 'line') {
          updated.push({type: 'line', x1: x-40, y1: y-30, x2: x+40, y2: y+30, color: drawColor});
        }
      } else {
        updated.push({type: 'point', x, y, color: drawColor});
      }
      setShapes(updated);
      // if we just added a shape and not a point, select it
      if(selectedShape && updated.length>0){
        setSelectedShapeIndex(updated.length-1);
      }
      redrawShapes(); 
    }catch(e){ console.warn(e) }
  }


  // helper geometry
  function pointInShape(x,y,shape){
    if(shape.type==='rectangle'){
      return x>=shape.x1 && x<=shape.x2 && y>=shape.y1 && y<=shape.y2;
    }
    if(shape.type==='circle'){
      const dx=x-shape.x, dy=y-shape.y; return dx*dx+dy*dy<=shape.r*shape.r;
    }
    if(shape.type==='triangle'){
      // barycentric
      const {x1,y1,x2,y2,x3,y3}=shape;
      const denom = (y2 - y3)*(x1 - x3) + (x3 - x2)*(y1 - y3);
      const a = ((y2 - y3)*(x - x3) + (x3 - x2)*(y - y3))/denom;
      const b = ((y3 - y1)*(x - x3) + (x1 - x3)*(y - y3))/denom;
      const c = 1 - a - b;
      return a>=0 && b>=0 && c>=0;
    }
    if(shape.type==='line'){
      const {x1,y1,x2,y2}=shape;
      const d = Math.hypot(x2-x1,y2-y1);
      const proj = ((x-x1)*(x2-x1)+(y-y1)*(y2-y1))/d;
      if(proj<0||proj>d) return false;
      const dist = Math.abs((x2-x1)*(y1-y)-(x1-x)*(y2-y1))/d;
      return dist<5;
    }
    return false;
  }
  function hitOnDeleteCross(x,y,shape){
    if(shape.type==='rectangle'||shape.type==='line'||shape.type==='triangle'){
      // approximate cross top-right of bbox
      const bx1 = shape.x1||Math.min(shape.x1,shape.x2,shape.x3||shape.x2);
      const by1 = shape.y1||Math.min(shape.y1,shape.y2,shape.y3||shape.y2);
      const bx2 = shape.x2||(shape.x1||0);
      const by2 = shape.y2||(shape.y1||0);
      const cx = bx2 - 7, cy = by1 + 7;
      return Math.abs(x-cx)<6 && Math.abs(y-cy)<6;
    }
    if(shape.type==='circle'){
      const cx = shape.x + shape.r/Math.sqrt(2);
      const cy = shape.y - shape.r/Math.sqrt(2);
      return Math.hypot(x-cx,y-cy)<8;
    }
    return false;
  }
  function hitOnResizeHandle(x,y,shape){
    if(shape.type==='rectangle'){
      return x>shape.x2-10 && y>shape.y2-10 && x<shape.x2 && y<shape.y2;
    }
    if(shape.type==='circle'){
      const dx=x-(shape.x+shape.r);
      const dy=y-(shape.y+shape.r);
      return dx> -8 && dy> -8 && dx<0 && dy<0;
    }
    return false;
  }

  async function saveBoth(){ 
    try {
      const imgData = imageSrc ? canvasRef.current.toDataURL('image/png') : null; 
      const payload = { text: (editorRef.current ? editorRef.current.value : ''), image: imgData }; 
      const res = await fetch('http://localhost:3000/api/save', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)}); 
      if (res.ok) {
        const j = await res.json(); 
        if(j.id) { 
          alert('Saved id:'+j.id); 
          loadEntries(); 
        }
      } else {
        alert('Error: Backend server not responding. Please start the backend.');
      }
    } catch (err) {
      alert('Error: Could not save. Backend server may not be running. Start it with: npm start');
      console.error(err);
    }
  }

  async function exportPDF(){
    try {
      const pdf = new jsPDF();
      const text = editorRef.current.value || '';
      const image = canvasRef.current.toDataURL('image/png');
      
      pdf.setFontSize(16);
      pdf.text('Notepad Export', 10, 10);
      
      pdf.setFontSize(12);
      let yPos = 25;
      const lines = pdf.splitTextToSize(text, 190);
      lines.forEach(line => {
        if (yPos > 270) {
          pdf.addPage();
          yPos = 10;
        }
        pdf.text(line, 10, yPos);
        yPos += 7;
      });
      
      if (imageSrc) {
        if (yPos > 250) pdf.addPage();
        pdf.addImage(image, 'PNG', 10, yPos || 10, 190, 100);
      }
      
      if (imageNote) {
        const noteYPos = yPos ? yPos + 110 : 120;
        if (noteYPos > 270) pdf.addPage();
        pdf.setFontSize(10);
        pdf.text('Image Notes:', 10, noteYPos);
        const noteLines = pdf.splitTextToSize(imageNote, 190);
        let notePosY = noteYPos + 7;
        noteLines.forEach(line => {
          if (notePosY > 270) {
            pdf.addPage();
            notePosY = 10;
          }
          pdf.text(line, 10, notePosY);
          notePosY += 7;
        });
      }
      
      pdf.save('notepad-export.pdf');
      alert('PDF exported successfully!');
    } catch (err) {
      console.error(err);
      alert('Error exporting PDF: ' + err.message);
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
        } else if ((e.key === 'z' && e.shiftKey) || (e.key === 'y')) {
          e.preventDefault();
          redo();
        } else if (e.key === 's') {
          e.preventDefault();
          saveBoth();
        } else if (e.key === 'n') {
          e.preventDefault();
          newFile();
        } else if (e.key === 'o') {
          e.preventDefault();
          openFile();
        } else if (e.key === 'x') {
          e.preventDefault();
          cut();
        } else if (e.key === 'c') {
          e.preventDefault();
          copy();
        } else if (e.key === 'v') {
          e.preventDefault();
          paste();
        }
      } else if (e.key === 'Delete') {
        deleteSelected();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history]);

  // Handle text changes in editor
  function handleEditorChange(e) {
    const newText = e.target.value;
    if (newText !== history[historyIndex]) {
      recordHistory(newText);
    }
  }

  // Toggle menus
  function toggleMenu(menuName) {
    setOpenMenus(prev => ({ ...prev, [menuName]: !prev[menuName] }));
  }

  // mouse event helpers
  function getCanvasCoords(ev){
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width/rect.width;
    const scaleY = canvas.height/rect.height;
    return {
      x: (ev.clientX - rect.left)*scaleX,
      y: (ev.clientY - rect.top)*scaleY
    };
  }

  function handleMouseMove(ev){
    if(!draggingShape && !resizingShape) return;
    const {x,y} = getCanvasCoords(ev);
    const idx = selectedShapeIndex;
    if(idx===null) return;
    const shape = shapes[idx];
    let updated = [...shapes];
    if(draggingShape && dragStart){
      const dx = x - dragStart.x;
      const dy = y - dragStart.y;
      // move shape by dx,dy
      if(shape.type==='rectangle' || shape.type==='line'){
        updated[idx] = {...shape, x1: shape.x1+dx, y1: shape.y1+dy, x2: shape.x2+dx, y2: shape.y2+dy};
      } else if(shape.type==='circle'){
        updated[idx] = {...shape, x: shape.x+dx, y: shape.y+dy};
      } else if(shape.type==='triangle'){
        updated[idx] = {...shape,
          x1: shape.x1+dx, y1: shape.y1+dy,
          x2: shape.x2+dx, y2: shape.y2+dy,
          x3: shape.x3+dx, y3: shape.y3+dy};
      }
      setDragStart({x,y});
      setShapes(updated);
      redrawShapes();
    }
    if(resizingShape && resizeStart){
      const dx = x - resizeStart.x;
      const dy = y - resizeStart.y;
      if(shape.type==='rectangle'){
        updated[idx] = {...shape, x2: shape.x2+dx, y2: shape.y2+dy};
      } else if(shape.type==='circle'){
        const dr = Math.sqrt(dx*dx+dy*dy);
        updated[idx] = {...shape, r: Math.max(5, shape.r+dr)};
      }
      setResizeStart({x,y});
      setShapes(updated);
      redrawShapes();
    }
  }

  function handleMouseUp(ev){
    if(draggingShape) setDraggingShape(false);
    if(resizingShape) setResizingShape(false);
    setDragStart(null);
    setResizeStart(null);
  }

  useEffect(()=>{
    const ov = overlayRef.current;
    if(!ov) return;
    ov.addEventListener('mousemove', handleMouseMove);
    ov.addEventListener('mouseup', handleMouseUp);
    ov.addEventListener('mouseleave', handleMouseUp);
    return ()=>{
      ov.removeEventListener('mousemove', handleMouseMove);
      ov.removeEventListener('mouseup', handleMouseUp);
      ov.removeEventListener('mouseleave', handleMouseUp);
    }
  }, [draggingShape, resizingShape, dragStart, resizeStart, selectedShapeIndex, shapes]);

  function closeAllMenus() {
    setOpenMenus({});
  }

  return (
    <div className={dark? 'dark root':'root'}>
      <div className="topbar">
        <div className="menu-bar">
          {/* File Menu */}
          <div className="menu-dropdown">
            <button onClick={() => toggleMenu('file')}>File</button>
            {openMenus.file && (
              <div className="dropdown-menu">
                <div onClick={() => { newFile(); closeAllMenus(); }}>New (Ctrl+N)</div>
                <div onClick={() => { openFile(); closeAllMenus(); }}>Open (Ctrl+O)</div>
                <hr />
                <div onClick={() => { 
                  const blob = new Blob([editorRef.current.value], {type:'text/plain'}); 
                  const a=document.createElement('a'); 
                  a.href=URL.createObjectURL(blob); 
                  a.download='note.txt'; 
                  a.click();
                  closeAllMenus();
                }}>Save Text</div>
                <div onClick={() => { if(!imageSrc) return; const a=document.createElement('a'); a.href=canvasRef.current.toDataURL('image/png'); a.download='image.png'; a.click(); closeAllMenus(); }}>Save Image</div>
                <div onClick={() => { exportPDF(); closeAllMenus(); }}>Export as PDF</div>
                <hr />
                <div onClick={() => { if (confirm('Exit application?')) window.close(); closeAllMenus(); }}>Exit</div>
              </div>
            )}
          </div>

          {/* Edit Menu */}
          <div className="menu-dropdown">
            <button onClick={() => toggleMenu('edit')}>Edit</button>
            {openMenus.edit && (
              <div className="dropdown-menu">
                <div onClick={() => { undo(); closeAllMenus(); }}>Undo (Ctrl+Z)</div>
                <div onClick={() => { redo(); closeAllMenus(); }}>Redo (Ctrl+Y)</div>
                <hr />
                <div onClick={() => { cut(); closeAllMenus(); }}>Cut (Ctrl+X)</div>
                <div onClick={() => { copy(); closeAllMenus(); }}>Copy (Ctrl+C)</div>
                <div onClick={() => { paste(); closeAllMenus(); }}>Paste (Ctrl+V)</div>
                <div onClick={() => { deleteSelected(); closeAllMenus(); }}>Delete</div>
                <hr />
                <div onClick={() => { searchBing(); closeAllMenus(); }}>Search with Bing</div>
              </div>
            )}
          </div>

          {/* Format Menu */}
          <div className="menu-dropdown">
            <button onClick={() => toggleMenu('format')}>Format</button>
            {openMenus.format && (
              <div className="dropdown-menu">
                <div onClick={() => { setWordWrap(!wordWrap); closeAllMenus(); }}>
                  {wordWrap ? '✓' : '□'} Word Wrap
                </div>
                <hr />
                <label>Font:</label>
                <select value={fontFamily} onChange={(e) => { setFontFamily(e.target.value); closeAllMenus(); }}>
                  <option value="Segoe UI">Segoe UI</option>
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Courier New">Courier New</option>
                  <option value="Comic Sans MS">Comic Sans MS</option>
                  <option value="Verdana">Verdana</option>
                </select>
                <label>Size:</label>
                <select value={fontSize} onChange={(e) => { setFontSize(e.target.value); closeAllMenus(); }}>
                  <option value="12px">12 px</option>
                  <option value="14px">14 px</option>
                  <option value="16px">16 px</option>
                  <option value="18px">18 px</option>
                  <option value="20px">20 px</option>
                  <option value="24px">24 px</option>
                </select>
              </div>
            )}
          </div>

          {/* Help Menu */}
          <div className="menu-dropdown">
            <button onClick={() => toggleMenu('help')}>Help</button>
            {openMenus.help && (
              <div className="dropdown-menu">
                <div onClick={() => { setShowHelpDialog(true); closeAllMenus(); }}>View Help</div>
                <div onClick={() => { setShowFeedbackDialog(true); closeAllMenus(); }}>Send Feedback</div>
                <div onClick={() => { setShowAboutDialog(true); closeAllMenus(); }}>About Notepad</div>
              </div>
            )}
          </div>


        </div>

        <div className="toolbar">
          <button onClick={()=>{ 
            const q=prompt('Find:'); 
            if(!q) return; 
            const idx=editorRef.current.value.indexOf(q); 
            if(idx>=0) editorRef.current.setSelectionRange(idx, idx+q.length); 
            else alert('Not found'); 
          }}>🔍 Find</button>
          <button onClick={()=>{ 
            const q=prompt('Find:'); 
            if(q==null) return; 
            const r=prompt('Replace with:'); 
            if(r==null) return; 
            editorRef.current.value = editorRef.current.value.split(q).join(r);
            recordHistory(editorRef.current.value);
          }}>Replace</button>
          <button onClick={()=>{ setFontSize((parseInt(fontSize)||16)+2 + 'px') }}>🔍+ Zoom In</button>
          <button onClick={()=>{ setFontSize(Math.max(8, (parseInt(fontSize)||16)-2) + 'px') }}>🔍- Zoom Out</button>

        </div>
      </div>

      <div className="main">
        <div className="dashboard">
          <div className="panel image-panel">
            <div className="image-controls">
              <input type="file" accept="image/*" onChange={handleImage} />
              <button onClick={()=>setImgScale(s=>s*1.2)}>🔍+ Zoom In</button>
              <button onClick={()=>setImgScale(s=>s/1.2)}>🔍- Zoom Out</button>
              <button onClick={()=>{ canvasRef.current.requestFullscreen?.() }}>⛶ Fullscreen</button>
              <button onClick={()=>{ setImageSrc(null); setShapes([]); setPixelInfo(null); setSelectedPoint(null); const ctx=canvasRef.current?.getContext('2d'); if(ctx) ctx.clearRect(0,0,canvasRef.current.width,canvasRef.current.height); }}>✕ Close</button>
            </div>

            <div className="drawing-controls">
              <div className="draw-row">
                <div style={{position: 'relative', display: 'inline-block'}}>
                  <button onClick={() => setShowShapesMenu(!showShapesMenu)}>
                    ◆ Shapes {selectedShape ? `(${selectedShape})` : ''}
                  </button>
                  {showShapesMenu && (
                    <div className="shapes-menu">
                      <div onClick={() => { setSelectedShape('rectangle'); setShowShapesMenu(false); }}>□ Rectangle</div>
                      <div onClick={() => { setSelectedShape('circle'); setShowShapesMenu(false); }}>○ Circle</div>
                      <div onClick={() => { setSelectedShape('triangle'); setShowShapesMenu(false); }}>△ Triangle</div>
                      <div onClick={() => { setSelectedShape('line'); setShowShapesMenu(false); }}>─ Line</div>
                      <hr />
                      <div onClick={() => { setSelectedShape(null); setShowShapesMenu(false); }}>✕ None</div>
                    </div>
                  )}
                </div>
                <input 
                  type="color" 
                  value={drawColor} 
                  onChange={(e) => setDrawColor(e.target.value)}
                  title="Shape Color"
                />
                <button onClick={() => { setShapes([]); redrawShapes(); setSelectedShape(null); }}>Clear</button>
              </div>
              {selectedShape && <p style={{margin: '5px 0', fontSize: '12px', color: '#888'}}>
                Selected: {selectedShape.charAt(0).toUpperCase() + selectedShape.slice(1)} - Click on image to add marker and shape
              </p>}
            </div>

            <div className="canvas-wrap">
              <canvas ref={canvasRef} className="imgCanvas" height={420}></canvas>
              <canvas ref={overlayRef} className="overlay" height={420} onMouseDown={onCanvasClick}></canvas>
            </div>

            <div className="export">
              <button onClick={()=>{ const blob = new Blob([editorRef.current?.value || ''], {type:'text/plain'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='note.txt'; a.click(); }}>Save Text</button>
              <button onClick={()=>{ if(!imageSrc) return alert('No image'); const a=document.createElement('a'); a.href=canvasRef.current.toDataURL('image/png'); a.download='image.png'; a.click(); }}>Save Image</button>
              <button onClick={exportPDF}>Export as PDF</button>
              <button onClick={saveBoth}>Save to DB</button>
            </div>
          </div>

          <div className="panel text-panel">
            <textarea 
              ref={editorRef} 
              className="editor" 
              onChange={handleEditorChange}
              placeholder="Write your notes about the image or general notepad content..."
              style={{
                fontFamily: fontFamily,
                fontSize: fontSize,
                whiteSpace: wordWrap ? 'normal' : 'nowrap',
                wordWrap: wordWrap ? 'break-word' : 'normal',
                overflowX: wordWrap ? 'auto' : 'scroll'
              }}
            />

            <div className="pixel-info">
              <h4>Pixel Information</h4>
              {pixelInfo ? (
                <div className="pixel-display">
                  <div className="pixel-color" style={{backgroundColor: pixelInfo.hex}}></div>
                  <div className="pixel-values">
                    <p><strong>RGB:</strong> ({pixelInfo.r}, {pixelInfo.g}, {pixelInfo.b})</p>
                    <p><strong>Alpha:</strong> {pixelInfo.a}</p>
                    <p><strong>Hex:</strong> {pixelInfo.hex}</p>
                    <p><strong>Position:</strong> X: {pixelInfo.x}, Y: {pixelInfo.y}</p>
                  </div>
                </div>
              ) : (
                <p style={{opacity: 0.6, fontSize: '14px'}}>Click on the image to see pixel information</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Help Dialog */}
      {showHelpDialog && (
        <div className="modal-overlay" onClick={() => setShowHelpDialog(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>Help - Notepad Application</h2>
            <div className="help-content">
              <h3>Keyboard Shortcuts</h3>
              <ul>
                <li><strong>Ctrl+N</strong> - New file</li>
                <li><strong>Ctrl+O</strong> - Open file</li>
                <li><strong>Ctrl+S</strong> - Save to database</li>
                <li><strong>Ctrl+Z</strong> - Undo</li>
                <li><strong>Ctrl+Y</strong> - Redo</li>
                <li><strong>Ctrl+X</strong> - Cut</li>
                <li><strong>Ctrl+C</strong> - Copy</li>
                <li><strong>Ctrl+V</strong> - Paste</li>
                <li><strong>Delete</strong> - Delete selected text</li>
              </ul>
              <h3>Features</h3>
              <ul>
                <li><strong>Image Processing</strong> - Upload images, zoom, and draw shapes</li>
                <li><strong>Shape Drawing</strong> - Draw rectangles and triangles on images</li>
                <li><strong>Pixel Analysis</strong> - Click on image to get RGB values</li>
                <li><strong>Export</strong> - Save as PDF, PNG, or to database</li>
                <li><strong>Text Formatting</strong> - Change font and size with Format menu</li>
                <li><strong>Search</strong> - Search and replace text or use Bing</li>
                <li><strong>Theme</strong> - Toggle between light and dark mode</li>
              </ul>
            </div>
            <button onClick={() => setShowHelpDialog(false)}>Close</button>
          </div>
        </div>
      )}

      {/* About Dialog */}
      {showAboutDialog && (
        <div className="modal-overlay" onClick={() => setShowAboutDialog(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>About Notepad</h2>
            <div className="about-content">
              <p><strong>Notepad + Image Tool v1.0</strong></p>
              <p>A modern notepad application with integrated image processing and database connectivity.</p>
              <p><strong>Features:</strong></p>
              <ul>
                <li>Full-featured text editor with undo/redo</li>
                <li>Image upload and annotation tools</li>
                <li>PDF export capability</li>
                <li>MySQL database integration</li>
                <li>Light/Dark theme support</li>
              </ul>
              <p><strong>Technologies:</strong> React, Node.js, MySQL, jsPDF</p>
              <p><strong>Developer:</strong> Your Team</p>
            </div>
            <button onClick={() => setShowAboutDialog(false)}>Close</button>
          </div>
        </div>
      )}

      {/* Feedback Dialog */}
      {showFeedbackDialog && (
        <div className="modal-overlay" onClick={() => setShowFeedbackDialog(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2>Send Feedback</h2>
            <textarea 
              placeholder="Please share your feedback, suggestions, or report issues..."
              style={{width: '100%', height: '150px', padding: '10px', marginBottom: '10px'}}
            />
            <div className="modal-buttons">
              <button onClick={() => {
                alert('Thank you for your feedback!');
                setShowFeedbackDialog(false);
              }}>Send</button>
              <button onClick={() => setShowFeedbackDialog(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
