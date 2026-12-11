const db = window.schoolSupabase;
const $ = (id) => document.getElementById(id);
const loginPanel = $('loginPanel'), app = $('app'), loginMessage = $('loginMessage');
let studentsCache = [];

function message(el, text, ok=false) {
  el.textContent = text; el.className = 'message ' + (ok ? 'success' : 'error');
  el.style.display = 'block';
}
function clearMessage(el) { el.style.display = 'none'; }
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function dateText(v) { return v ? new Date(v).toLocaleDateString() : '—'; }
function formObject(form) { return Object.fromEntries(new FormData(form).entries()); }
function setBusy(form, busy) { const b=form.querySelector('button[type="submit"]'); if(b){b.disabled=busy;b.textContent=busy?'Saving…':b.dataset.label||b.textContent;} }
async function requireDb() {
  if (!db) { message(loginMessage, 'Supabase is not configured. Edit config.js first.'); return false; }
  return true;
}
async function boot() {
  if (!(await requireDb())) return;
  const { data: { session } } = await db.auth.getSession();
  if (session) await verifyAdmin();
}
async function verifyAdmin() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) return showLogin();
  const { data: profile, error } = await db.from('profiles')
    .select('full_name, role').eq('user_id', user.id).maybeSingle();
  if (error || !profile || profile.role !== 'admin') {
    await db.auth.signOut();
    message(loginMessage, 'This account does not have school administrator permission. Ask the project owner to assign the admin role.');
    return showLogin();
  }
  loginPanel.style.display='none'; app.style.display='block'; $('logoutBtn').classList.remove('hidden');
  $('adminName').textContent='Signed in: ' + profile.full_name;
  await refreshAll();
}
function showLogin(){loginPanel.style.display='block';app.style.display='none';$('logoutBtn').classList.add('hidden');}
$('loginForm').addEventListener('submit', async e=>{
  e.preventDefault(); clearMessage(loginMessage);
  if (!(await requireDb())) return;
  const {error}=await db.auth.signInWithPassword({email:$('loginEmail').value,password:$('loginPassword').value});
  if(error){message(loginMessage,error.message);return;}
  await verifyAdmin();
});
$('logoutBtn').addEventListener('click',async()=>{await db.auth.signOut();showLogin();});
document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===btn));
  document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id===btn.dataset.tab));
}));
async function runQuery(query, successText) {
  const {error}=await query;
  if(error){message($('globalMessage'),error.message);return false;}
  message($('globalMessage'),successText,true); await refreshAll(); return true;
}
async function refreshAll(){
  await Promise.all([loadAdmissions(),loadStudents(),loadAttendance(),loadFees(),loadResults(),loadNotices(),loadCounts()]);
}
async function loadCounts(){
  const specs=[['admission_enquiries','countAdmissions'],['students','countStudents'],['notices','countNotices'],['fee_records','countFees']];
  for(const [table,id] of specs){const {count}=await db.from(table).select('*',{count:'exact',head:true});$(id).textContent=count??'—';}
}
async function loadAdmissions(){
  const {data,error}=await db.from('admission_enquiries').select('*').order('created_at',{ascending:false}).limit(300);
  if(error){$('admissionsRows').innerHTML='<tr><td colspan="6">Unable to load enquiries.</td></tr>';return;}
  $('admissionsRows').innerHTML=(data||[]).map(x=>`<tr><td>${esc(x.reference_no)}</td><td><b>${esc(x.student_name)}</b><br>${esc(x.class_applying)}</td><td>${esc(x.parent_name)}<br>${esc(x.mobile)}<br>${esc(x.email)}</td><td>${dateText(x.created_at)}</td><td><select id="status-${x.id}">${['new','contacted','under_review','accepted','rejected'].map(s=>`<option ${x.status===s?'selected':''} value="${s}">${s.replace('_',' ')}</option>`).join('')}</select></td><td><button class="btn secondary" onclick="updateAdmission(${x.id})">Save</button></td></tr>`).join('')||'<tr><td colspan="6">No admission enquiries yet.</td></tr>';
}
window.updateAdmission=async id=>{const status=$('status-'+id).value;await runQuery(db.from('admission_enquiries').update({status}).eq('id',id),'Admission status updated.');};
async function loadStudents(){
  const {data,error}=await db.from('students').select('*').order('full_name').limit(500);
  if(error)return;
  studentsCache=data||[];
  ['attendanceStudent','feeStudent','resultStudent'].forEach(id=>$(id).innerHTML='<option value="">Select student</option>'+studentsCache.map(s=>`<option value="${s.id}">${esc(s.admission_no)} — ${esc(s.full_name)} (${esc(s.class_name)})</option>`).join(''));
  $('studentsRows').innerHTML=studentsCache.map(s=>`<tr><td>${esc(s.admission_no)}</td><td>${esc(s.full_name)}</td><td>${esc(s.class_name)} ${esc(s.section||'')}</td><td>${esc(s.parent_name)}</td><td>${esc(s.parent_phone)}</td><td>${esc(s.status)}</td><td><button class="btn danger" onclick="deleteRow('students','${s.id}')">Delete</button></td></tr>`).join('')||'<tr><td colspan="7">No students added.</td></tr>';
}
$('studentForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,d=formObject(f);d.date_of_birth=d.date_of_birth||null;d.section=d.section||null;
  await runQuery(db.from('students').insert(d),'Student added.');f.reset();
});
async function loadAttendance(){
  const {data,error}=await db.from('attendance').select('id,attendance_date,attendance_status,remarks,students(full_name,class_name)').order('attendance_date',{ascending:false}).limit(300);
  if(error)return;
  $('attendanceRows').innerHTML=(data||[]).map(a=>`<tr><td>${dateText(a.attendance_date)}</td><td>${esc(a.students?.full_name)}</td><td>${esc(a.students?.class_name)}</td><td>${esc(a.attendance_status)}</td><td>${esc(a.remarks)}</td></tr>`).join('')||'<tr><td colspan="5">No attendance records.</td></tr>';
}
$('attendanceForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,d=formObject(f);d.remarks=d.remarks||null;
  await runQuery(db.from('attendance').upsert(d,{onConflict:'student_id,attendance_date'}),'Attendance saved.');f.reset();f.elements.attendance_date.value=new Date().toISOString().slice(0,10);
});
async function loadFees(){
  const {data,error}=await db.from('fee_records').select('*,students(full_name,admission_no)').order('created_at',{ascending:false}).limit(300);
  if(error)return;
  $('feesRows').innerHTML=(data||[]).map(x=>`<tr><td>${esc(x.students?.full_name)}<br>${esc(x.students?.admission_no)}</td><td>${esc(x.academic_year)}</td><td>₹${Number(x.amount_due).toFixed(2)}</td><td>₹${Number(x.amount_paid).toFixed(2)}</td><td>₹${(Number(x.amount_due)-Number(x.amount_paid)).toFixed(2)}</td><td>${esc(x.payment_status)}</td><td><button class="btn danger" onclick="deleteRow('fee_records','${x.id}')">Delete</button></td></tr>`).join('')||'<tr><td colspan="7">No fee records.</td></tr>';
}
$('feeForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,d=formObject(f);d.amount_due=Number(d.amount_due);d.amount_paid=Number(d.amount_paid||0);d.due_date=d.due_date||null;d.notes=d.notes||null;d.payment_status=d.amount_paid===0?'unpaid':(d.amount_paid>=d.amount_due?'paid':'partial');
  await runQuery(db.from('fee_records').insert(d),'Fee record saved.');f.reset();
});
async function loadResults(){
  const {data,error}=await db.from('exam_results').select('*,students(full_name,admission_no)').order('created_at',{ascending:false}).limit(300);
  if(error)return;
  $('resultsRows').innerHTML=(data||[]).map(x=>`<tr><td>${esc(x.students?.full_name)}</td><td>${esc(x.exam_name)}<br>${esc(x.academic_year)}</td><td>${esc(x.subject)}</td><td>${x.marks_obtained}/${x.max_marks}</td><td>${(Number(x.marks_obtained)/Number(x.max_marks)*100).toFixed(1)}%</td><td><button class="btn danger" onclick="deleteRow('exam_results','${x.id}')">Delete</button></td></tr>`).join('')||'<tr><td colspan="6">No results entered.</td></tr>';
}
$('resultForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,d=formObject(f);d.max_marks=Number(d.max_marks);d.marks_obtained=Number(d.marks_obtained);
  await runQuery(db.from('exam_results').upsert(d,{onConflict:'student_id,academic_year,exam_name,subject'}),'Exam result saved.');f.reset();
});
async function loadNotices(){
  const {data,error}=await db.from('notices').select('*').order('publish_date',{ascending:false}).limit(300);
  if(error)return;
  $('noticesRows').innerHTML=(data||[]).map(n=>`<tr><td>${dateText(n.publish_date)}</td><td>${esc(n.title)}</td><td>${esc(n.body)}</td><td>${n.is_published?'Yes':'Draft'}</td><td><button class="btn danger" onclick="deleteRow('notices','${n.id}')">Delete</button></td></tr>`).join('')||'<tr><td colspan="5">No notices.</td></tr>';
}
$('noticeForm').addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,d=formObject(f);d.is_published=d.is_published==='true';
  await runQuery(db.from('notices').insert(d),'Notice saved.');f.reset();f.elements.publish_date.value=new Date().toISOString().slice(0,10);
});
window.deleteRow=async(table,id)=>{
  if(!confirm('Delete this record? This action cannot be undone.'))return;
  await runQuery(db.from(table).delete().eq('id',id),'Record deleted.');
};
const today=new Date().toISOString().slice(0,10);
$('attendanceForm').elements.attendance_date.value=today;
$('noticeForm').elements.publish_date.value=today;
boot();
