import React, { useEffect, useState } from 'react';
import { motion } from "framer-motion";
import {
  DndContext,
  closestCenter,
  useSensor,
  useSensors,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// -------------------------
// Styles injection (no external CSS file required)
// This avoids build errors when ./styles.css is missing.
// -------------------------
const INJECTED_CSS_ID = 'task-board-injected-styles';
const APP_CSS = `
:root{
  --bg: #f7f7f8;
  --panel: #ffffff;
  --muted: #666666;
  --accent: #4f46e5;
  --success: #10b981;
  --danger: #ef4444;
  --card-shadow: 0 6px 18px rgba(19,19,24,0.04);
}
@media (prefers-color-scheme: dark){
  :root{
    --bg: #0b1020;
    --panel: #0f1724;
    --muted: #9aa4b2;
    --accent: #7c3aed;
    --success: #34d399;
    --danger: #f87171;
    --card-shadow: 0 6px 18px rgba(2,6,23,0.6);
  }
}
*{box-sizing:border-box}
body,html,#root{height:100%}
.app-root{min-height:100vh;background:var(--bg);font-family:Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial;padding:18px}
.app-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.app-header h1{margin:0;font-size:1.25rem}
.header-actions{display:flex;align-items:center;gap:8px}
.header-actions input, .header-actions select{padding:8px;border-radius:8px;border:1px solid rgba(0,0,0,0.08);background:var(--panel)}
.header-actions button, .col-actions button, .col-config button, .col-add button{padding:8px 10px;border-radius:8px;border:none;background:var(--accent);color:white;cursor:pointer}
.import-btn{position:relative;overflow:hidden;display:inline-block}
.import-btn input[type=file]{position:absolute;left:0;top:0;opacity:0;width:100%;height:100%;cursor:pointer}
.columns-row{display:flex;gap:16px}
.columns-config{width:220px;background:var(--panel);padding:12px;border-radius:12px;box-shadow:var(--card-shadow);flex-shrink:0}
.columns-config h3{margin-top:0}
.col-config{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.col-config input{flex:1;padding:6px;border-radius:8px;border:1px solid rgba(0,0,0,0.06);background:transparent}
.col-add{display:flex;gap:8px;margin-top:8px}
.board-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;flex:1}
.column{background:var(--panel);padding:12px;border-radius:12px;box-shadow:var(--card-shadow);display:flex;flex-direction:column;min-height:120px}
.col-header{display:flex;flex-direction:column;gap:8px}
.col-actions{display:flex;gap:8px}
.col-actions input{flex:1}
.tasks-list{margin-top:8px;display:flex;flex-direction:column;gap:10px}
.task-wrapper{display:flex;gap:8px;align-items:flex-start}
.task-card{background:linear-gradient(180deg, rgba(255,255,255,0.9), var(--panel));padding:10px;border-radius:10px;border:1px solid rgba(0,0,0,0.03);box-shadow:var(--card-shadow);flex:1}
.task-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.task-title{display:block}
.prio{font-size:0.75rem;padding:4px 6px;border-radius:8px;color:white}
.prio-high{background:var(--danger)}
.prio-medium{background:#f59e0b}
.prio-low{background:var(--success)}
.task-desc{margin-top:6px;color:var(--muted);font-size:0.9rem}
.task-meta{margin-top:8px;font-size:0.8rem;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap}
.meta-item{background:rgba(0,0,0,0.03);padding:4px 6px;border-radius:6px}
.task-controls{display:flex;flex-direction:column;gap:6px;margin-left:6px}
.task-controls button{background:transparent;border:1px solid rgba(0,0,0,0.06);padding:6px;border-radius:8px;cursor:pointer}
.move-to{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.app-footer{margin-top:18px;text-align:center;color:var(--muted)}
`;

// -------------------------
// Helper: generate a simple stable-ish id
// -------------------------
const genId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;

const defaultColumns = [
  { id: 'todo', title: 'To Do' },
  { id: 'inProcess', title: 'In Process' },
  { id: 'results', title: 'Results' },
  { id: 'done', title: 'Done' },
];

const sampleTasks = [
  { id: genId(), title: 'Buy groceries', description: 'Milk, eggs, bread', due: '', priority: 'Medium', tags: ['home'] , column: 'todo'},
  { id: genId(), title: 'Finish math worksheet', description: 'Chapter 5', due: '', priority: 'High', tags: ['study'], column: 'inProcess'},
  { id: genId(), title: 'Email project results', description: '', due: '', priority: 'Low', tags: [], column: 'results'},
];

function SortableItem({ task, index }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: task.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <motion.div
      layout
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="task-card"
      title={task.description || task.title}
      role="listitem"
      tabIndex={0}
    >
      <div className="task-top">
        <strong className="task-title">{task.title}</strong>
        <span className={`prio prio-${task.priority.toLowerCase()}`}>{task.priority}</span>
      </div>
      {task.description ? <div className="task-desc">{task.description}</div> : null}
      <div className="task-meta">
        {task.due ? <span className="meta-item">Due: {task.due}</span> : null}
        {task.tags && task.tags.length ? <span className="meta-item">#{task.tags.join(', #')}</span> : null}
      </div>
    </motion.div>
  );
}

export default function App() {
  // inject CSS once (avoids missing-file build error)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.getElementById(INJECTED_CSS_ID)) return;
    const style = document.createElement('style');
    style.id = INJECTED_CSS_ID;
    style.innerText = APP_CSS;
    document.head.appendChild(style);
    return () => { /* keep styles for the session */ };
  }, []);

  // columns configuration (user-customizable)
  const [columns, setColumns] = useState(() => {
    try {
      const raw = localStorage.getItem('tb_columns');
      return raw ? JSON.parse(raw) : defaultColumns;
    } catch (e) { return defaultColumns; }
  });

  // tasks stored as array of objects
  const [tasks, setTasks] = useState(() => {
    try {
      const raw = localStorage.getItem('tb_tasks');
      return raw ? JSON.parse(raw) : sampleTasks;
    } catch (e) { return sampleTasks; }
  });

  // UI state
  const [quickInput, setQuickInput] = useState('');
  const [activeCol, setActiveCol] = useState(columns[0]?.id || 'todo');
  const [query, setQuery] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [sortMode, setSortMode] = useState('manual'); // manual / due / priority

  // sensors for dnd-kit
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor)
  );

  // persist to localStorage on changes
  useEffect(() => { localStorage.setItem('tb_tasks', JSON.stringify(tasks)); }, [tasks]);
  useEffect(() => { localStorage.setItem('tb_columns', JSON.stringify(columns)); }, [columns]);

  // derived: tasks grouped by column
  const grouped = columns.reduce((acc, col) => {
    acc[col.id] = tasks.filter(t => t.column === col.id);
    return acc;
  }, {});

  // handlers
  const handleAddQuick = (colId) => {
    if (!quickInput.trim()) return;
    const newTask = {
      id: genId(),
      title: quickInput.trim(),
      description: '',
      due: '',
      priority: 'Medium',
      tags: [],
      column: colId,
    };
    setTasks(prev => [newTask, ...prev]);
    setQuickInput('');
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || !active) return;
    const activeId = active.id;
    const overId = over.id;
    if (!activeId || !overId) return;
    if (activeId === overId) return;

    // find active task and over task
    const activeTask = tasks.find(t => t.id === activeId);
    const overTask = tasks.find(t => t.id === overId);

    // if dropping onto a task (overTask), place before it
    if (activeTask && overTask) {
      setTasks(prev => {
        const without = prev.filter(t => t.id !== activeId);
        const idx = Math.max(0, without.findIndex(t => t.id === overTask.id));
        const moved = { ...activeTask, column: overTask.column };
        without.splice(idx, 0, moved);
        return without;
      });
      return;
    }

    // otherwise, try to interpret `overId` as column id and append to that column
    const col = columns.find(c => c.id === overId);
    if (col) {
      setTasks(prev => prev.map(t => t.id === activeId ? { ...t, column: col.id } : t));
    }
  };

  // move task to end of column (drop on column header buttons)
  const moveTaskToColumn = (taskId, toColumn) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, column: toColumn } : t));
  };

  const addColumn = (title) => {
    const id = title.toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,20) || genId();
    setColumns(prev => [...prev, { id, title }]);
  };

  const renameColumn = (id, title) => {
    setColumns(prev => prev.map(c => c.id === id ? { ...c, title } : c));
  };

  const removeColumn = (id) => {
    if (!confirm('Remove column and move its tasks to the first column?')) return;
    setTasks(prev => prev.map(t => t.column === id ? { ...t, column: columns[0].id } : t));
    setColumns(prev => prev.filter(c => c.id !== id));
  };

  const updateTask = (id, patch) => setTasks(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t));
  const deleteTask = (id) => { if (!confirm('Delete task?')) return; setTasks(prev => prev.filter(t => t.id !== id)); };

  // export / import JSON
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ columns, tasks }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'task-board-export.json';
    a.click(); URL.revokeObjectURL(url);
  };

  const importJSON = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (parsed.tasks && parsed.columns) {
          setTasks(parsed.tasks);
          setColumns(parsed.columns);
        } else alert('Invalid file');
      } catch (err) { alert('Invalid JSON'); }
    };
    reader.readAsText(file);
  };

  // quick derived lists for UI
  const allTags = Array.from(new Set(tasks.flatMap(t => t.tags || [])));

  // filtered and sorted view per column
  const renderTasks = (colId) => {
    let list = grouped[colId] || [];
    if (query) list = list.filter(t => (t.title + ' ' + t.description).toLowerCase().includes(query.toLowerCase()));
    if (filterTag) list = list.filter(t => (t.tags || []).includes(filterTag));
    if (sortMode === 'due') list = [...list].sort((a,b) => (a.due || '') > (b.due || '') ? 1 : -1);
    if (sortMode === 'priority') list = [...list].sort((a,b) => {
      const map = { High: 0, Medium: 1, Low: 2 };
      return (map[a.priority] || 1) - (map[b.priority] || 1);
    });
    return list;
  };

  // derived: tasks grouped by column (recompute here so it's up-to-date)
  const grouped = columns.reduce((acc, col) => {
    acc[col.id] = tasks.filter(t => t.column === col.id);
    return acc;
  }, {});

  return (
    <div className="app-root">
      <header className="app-header">
        <h1>Task Board</h1>
        <div className="header-actions">
          <input placeholder="Search tasks..." value={query} onChange={e=>setQuery(e.target.value)} />
          <select value={sortMode} onChange={e=>setSortMode(e.target.value)}>
            <option value="manual">Manual</option>
            <option value="due">Sort by due date</option>
            <option value="priority">Sort by priority</option>
          </select>
          <select value={filterTag} onChange={e=>setFilterTag(e.target.value)}>
            <option value="">All tags</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <button onClick={exportJSON}>Export JSON</button>
          <label className="import-btn">
            Import
            <input type="file" accept="application/json" onChange={e=>importJSON(e.target.files[0])} />
          </label>
        </div>
      </header>

      <main>
        <div className="columns-row">
          <div className="columns-config">
            <h3>Columns</h3>
            {columns.map(c => (
              <div className="col-config" key={c.id}>
                <input value={c.title} onChange={e=>renameColumn(c.id, e.target.value)} />
                <button onClick={()=>removeColumn(c.id)}>Remove</button>
              </div>
            ))}
            <div className="col-add">
              <input placeholder="New column title" id="new-col" />
              <button onClick={()=>{ const v = document.getElementById('new-col').value.trim(); if(v) { addColumn(v); document.getElementById('new-col').value=''; }}}>Add</button>
            </div>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <div className="board-grid">
              {columns.map(col => (
                <section className="column" key={col.id} aria-label={col.title} id={col.id}>
                  <div className="col-header">
                    <h2>{col.title}</h2>
                    <div className="col-actions">
                      <input placeholder="Quick add..." value={activeCol===col.id?quickInput:''} onChange={e=>{ setActiveCol(col.id); setQuickInput(e.target.value); }} onKeyDown={e=>{ if(e.key==='Enter') handleAddQuick(col.id); }} />
                      <button onClick={()=>handleAddQuick(col.id)}>Add</button>
                    </div>
                  </div>

                  <SortableContext items={renderTasks(col.id).map(t=>t.id)} strategy={verticalListSortingStrategy}>
                    <div className="tasks-list" role="list">
                      {renderTasks(col.id).map((task, idx) => (
                        <div key={task.id} className="task-wrapper">
                          <SortableItem task={task} index={idx} />
                          <div className="task-controls">
                            <button onClick={()=>{ const newTitle = prompt('Edit title', task.title); if(newTitle!=null) updateTask(task.id,{ title: newTitle }); }}>Edit</button>
                            <button onClick={()=>{ const d = prompt('Description', task.description); if(d!=null) updateTask(task.id,{ description: d }); }}>Desc</button>
                            <button onClick={()=>{ const due = prompt('Due date (YYYY-MM-DD)', task.due); if(due!=null) updateTask(task.id,{ due }); }}>Due</button>
                            <button onClick={()=>{ const p = prompt('Priority (High/Medium/Low)', task.priority); if(p!=null) updateTask(task.id,{ priority: p }); }}>Prio</button>
                            <button onClick={()=>{ const tags = prompt('Tags comma separated', (task.tags||[]).join(',')); if(tags!=null) updateTask(task.id,{ tags: tags.split(',').map(s=>s.trim()).filter(Boolean) }); }}>Tags</button>
                            <button onClick={()=>deleteTask(task.id)}>Delete</button>
                            <div className="move-to">
                              Move to:
                              {columns.map(cc => <button key={cc.id} onClick={()=>moveTaskToColumn(task.id, cc.id)}>{cc.title}</button>)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </SortableContext>
                </section>
              ))}
            </div>
          </DndContext>
        </div>
      </main>

      <footer className="app-footer">
        <small>Local autosave • Export to JSON for GitHub backup / sharing</small>
      </footer>
    </div>
  );
}
