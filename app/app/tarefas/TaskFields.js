export default function TaskFields({ t = {}, team }) {
  return (
    <>
      <div className="field"><label>Título</label><input name="title" defaultValue={t.title} required minLength={2} maxLength={200} /></div>
      <div className="field"><label>Descrição</label><textarea name="description" defaultValue={t.description || ''} maxLength={5000} /></div>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="field"><label>Status</label><select name="status" defaultValue={t.status || 'todo'}><option value="todo">A fazer</option><option value="doing">Em andamento</option><option value="review">Em revisão</option><option value="done">Concluída</option></select></div>
        <div className="field"><label>Prioridade</label><select name="priority" defaultValue={t.priority || 'normal'}><option value="baixa">Baixa</option><option value="normal">Normal</option><option value="alta">Alta</option></select></div>
        <div className="field"><label>Prazo</label><input type="date" name="due_date" defaultValue={t.due_date || ''} /></div>
        <div className="field"><label>Responsável</label><select name="assignee_id" defaultValue={t.assignee_id || ''}><option value="">Ninguém</option>{team.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
      </div>
      <div className="field"><label>Nº do processo (opcional)</label><input name="process_number" defaultValue={t.process_number || ''} placeholder="0000000-00.0000.0.00.0000" maxLength={30} /></div>
    </>
  );
}
