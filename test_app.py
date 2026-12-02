import base64,os,re,sqlite3,subprocess,sys,tempfile,unittest,zlib
os.environ['SSPS_DATA_DIR']=tempfile.mkdtemp()
os.environ['SSPS_ADMIN_PASSWORD']='Test-only-password-123'
import app
class SecurityTests(unittest.TestCase):
 def test_workflow(self):
  app.init(); a=app.app.test_client(); b=app.app.test_client(); f=app.app.test_client()
  def post(c,p,d):
   t=c.get('/api/csrf').json['token']; return c.post('/api/'+p,json=d,headers={'X-CSRF-Token':t})
  self.assertEqual(post(a,'login',{'username':'admin','password':os.environ['SSPS_ADMIN_PASSWORD']}).status_code,200)
  self.assertEqual(post(a,'users',{'username':'mentor','password':'Faculty-password-123','full_name':'Mentor','role':'faculty'}).status_code,200)
  self.assertEqual(post(f,'login',{'username':'mentor','password':'Faculty-password-123'}).status_code,200)
  self.assertEqual(post(b,'register',{'username':'learner','password':'Student-password-123','full_name':'Learner'}).status_code,200)
  sid=b.get('/api/me').json['id']; self.assertEqual(b.get('/api/users').status_code,403)
  self.assertEqual(b.get('/api/portfolio/1').status_code,403)
  self.assertEqual(b.post('/api/items/projects',json={'title':'Demo'}).status_code,403)
  self.assertEqual(post(b,'items/projects',{'title':'Demo','link':'javascript:alert(1)'}).status_code,400)
  r=post(b,'items/projects',{'title':'Demo','link':'https://example.com'}); self.assertEqual(r.status_code,200); iid=r.json['id']
  self.assertEqual(post(b,f'verify/projects/{iid}',{'status':'Verified'}).status_code,403)
  self.assertEqual(post(f,f'verify/projects/{iid}',{'status':'Verified'}).status_code,200)
  self.assertEqual(b.get(f'/api/portfolio/{sid}').json['projects'][0]['status'],'Verified')
  self.assertEqual(a.get('/api/audit').json[0]['action'],'Verified')
  self.assertEqual(b.get('/api/audit').status_code,403)
  self.assertEqual(post(b,'logout',{}).status_code,200)
  self.assertEqual(b.get('/api/me').status_code,401)
 def test_role_pages(self):
  app.init(); c = app.app.test_client()
  r_index = c.get('/')
  self.assertEqual(r_index.status_code, 200)
  self.assertIn(b'Skillfolio', r_index.data)
  self.assertIn(b'portal.js', r_index.data)

  r_student = c.get('/student')
  self.assertEqual(r_student.status_code, 200)
  self.assertIn(b'Student Portal', r_student.data)
  self.assertIn(b'student.js', r_student.data)

  r_faculty = c.get('/faculty')
  self.assertEqual(r_faculty.status_code, 200)
  self.assertIn(b'Faculty Portal', r_faculty.data)
  self.assertIn(b'faculty.js', r_faculty.data)

  r_admin = c.get('/admin')
  self.assertEqual(r_admin.status_code, 200)
  self.assertIn(b'Admin Command Center', r_admin.data)
  self.assertIn(b'admin.js', r_admin.data)

  r_public = c.get('/p/learner')
  self.assertEqual(r_public.status_code, 200)
  self.assertIn(b'public_portfolio.js', r_public.data)

 def test_public_portfolio_api(self):
  app.init(); c = app.app.test_client()
  def post(client, p, d):
   t = client.get('/api/csrf').json['token']
   return client.post('/api/' + p, json=d, headers={'X-CSRF-Token': t})

  # Register student
  r_reg = post(c, 'register', {'username': 'radar_student', 'password': 'Password-12345!', 'full_name': 'Radar Student'})
  self.assertEqual(r_reg.status_code, 200)

  # Hidden by default when is_public is off
  self.assertEqual(c.get('/api/public/portfolio/radar_student').status_code, 404)
  self.assertEqual(c.get('/api/public/portfolio/radar_student/pdf').status_code, 404)

  # Enable public sharing
  self.assertEqual(post(c, 'privacy', {'is_public': True}).status_code, 200)

  # Check public API when no verified skills yet
  res = c.get('/api/public/portfolio/radar_student')
  self.assertEqual(res.status_code, 200)
  d = res.json
  self.assertEqual(d['user']['username'], 'radar_student')
  self.assertEqual(len(d['skills']), 0)
  self.assertEqual(len(d['radar']), 0)

  # Public PDF works
  pdf_res = c.get('/api/public/portfolio/radar_student/pdf')
  self.assertEqual(pdf_res.status_code, 200)
  self.assertEqual(pdf_res.content_type, 'application/pdf')

  # Non-existent candidate gives 404
  self.assertEqual(c.get('/api/public/portfolio/non_existent_xyz').status_code, 404)

 def test_features_2_3_4(self):
  app.init(); c = app.app.test_client(); a = app.app.test_client(); f = app.app.test_client()
  def post(client, p, d):
   t = client.get('/api/csrf').json['token']
   return client.post('/api/' + p, json=d, headers={'X-CSRF-Token': t})

  # Login admin
  self.assertEqual(post(a, 'login', {'username': 'admin', 'password': os.environ['SSPS_ADMIN_PASSWORD']}).status_code, 200)

  # Create faculty & student
  post(a, 'users', {'username': 'faculty_batch', 'password': 'Faculty-Pass-123!', 'full_name': 'Prof Batch', 'role': 'faculty'})
  self.assertEqual(post(f, 'login', {'username': 'faculty_batch', 'password': 'Faculty-Pass-123!'}).status_code, 200)

  post(c, 'register', {'username': 'student_notif', 'password': 'Student-Pass-123!', 'full_name': 'Notif Student'})
  st_uid = c.get('/api/me').json['id']

  # Student submits 2 skills
  cat_data = c.get('/api/catalog').json
  s1 = cat_data['skills'][0]['id']
  s2 = cat_data['skills'][1]['id']
  r1 = post(c, 'items/skills', {'skill_id': s1, 'level': 3, 'evidence': 'Project A'})
  r2 = post(c, 'items/skills', {'skill_id': s2, 'level': 4, 'evidence': 'Project B'})

  # Test Feature 3: Batch Verification
  batch_res = post(f, 'verify/batch', {
   'items': [{'kind': 'skills', 'id': r1.json['id']}, {'kind': 'skills', 'id': r2.json['id']}],
   'status': 'Verified',
   'remarks': 'Approved in batch'
  })
  self.assertEqual(batch_res.status_code, 200)
  self.assertEqual(batch_res.json['count'], 2)

  # Test Feature 2: In-App Notifications for Student
  notifs_res = c.get('/api/notifications')
  self.assertEqual(notifs_res.status_code, 200)
  self.assertEqual(notifs_res.json['unread'], 2)
  self.assertEqual(len(notifs_res.json['notifications']), 2)

  # Mark notifications read
  self.assertEqual(post(c, 'notifications/read', {}).status_code, 200)
  self.assertEqual(c.get('/api/notifications').json['unread'], 0)

  # Test Feature 4a: Admin Password Reset
  reset_res = post(a, f'users/{st_uid}/reset-password', {'password': 'New-Strong-Password-123!'})
  self.assertEqual(reset_res.status_code, 200)

  # Verify student can sign in with new password
  new_login = post(c, 'login', {'username': 'student_notif', 'password': 'New-Strong-Password-123!'})
  self.assertEqual(new_login.status_code, 200)

  # Test Feature 4b: Institutional CSV Exports
  for ds in ('students', 'skills', 'audit'):
   r_csv = a.get(f'/api/export/{ds}')
   self.assertEqual(r_csv.status_code, 200)
   self.assertIn('text/csv', r_csv.content_type)
   self.assertTrue(len(r_csv.data) > 0)

 def test_concurrent_multi_role_tokens_and_pipelines(self):
  app.init()
  # Single device test client
  device = app.app.test_client()
  def post_raw(path, data, token=None):
   headers = {'Content-Type': 'application/json'}
   if token:
    headers['X-Auth-Token'] = token
   else:
    csrf = device.get('/api/csrf').json['token']
    headers['X-CSRF-Token'] = csrf
   return device.post('/api/' + path, json=data, headers=headers)

  # 1. Login Admin and retrieve admin token
  r_admin = post_raw('login', {'username': 'admin', 'password': os.environ['SSPS_ADMIN_PASSWORD']})
  self.assertEqual(r_admin.status_code, 200)
  token_admin = r_admin.json['token']
  self.assertTrue(bool(token_admin))

  # 2. Provision faculty account and get faculty token
  post_raw('users', {'username': 'dr_concurrent', 'password': 'Faculty-Pass-456!', 'full_name': 'Dr Concurrent', 'role': 'faculty'}, token=token_admin)
  r_fac = post_raw('login', {'username': 'dr_concurrent', 'password': 'Faculty-Pass-456!'})
  self.assertEqual(r_fac.status_code, 200)
  token_faculty = r_fac.json['token']
  self.assertTrue(bool(token_faculty))
  self.assertNotEqual(token_admin, token_faculty)

  # 3. Register student and get student token
  r_stu = post_raw('register', {'username': 'stu_concurrent', 'password': 'Student-Pass-456!', 'full_name': 'Concurrent Student'})
  self.assertEqual(r_stu.status_code, 200)
  token_student = r_stu.json['token']
  self.assertTrue(bool(token_student))
  self.assertNotEqual(token_student, token_faculty)
  self.assertNotEqual(token_student, token_admin)

  # 3b. Register ANOTHER student without logging out of the first student
  r_stu2 = post_raw('register', {'username': 'stu_second', 'password': 'Student2-Pass-789!', 'full_name': 'Second Student'})
  self.assertEqual(r_stu2.status_code, 200)
  token_student2 = r_stu2.json['token']
  self.assertTrue(bool(token_student2))
  self.assertNotEqual(token_student, token_student2)

  # 3c. Provision ANOTHER faculty without logging out
  post_raw('users', {'username': 'dr_second_faculty', 'password': 'Faculty2-Pass-789!', 'full_name': 'Dr Second Faculty', 'role': 'faculty'}, token=token_admin)
  r_fac2 = post_raw('login', {'username': 'dr_second_faculty', 'password': 'Faculty2-Pass-789!'})
  self.assertEqual(r_fac2.status_code, 200)
  token_faculty2 = r_fac2.json['token']
  self.assertTrue(bool(token_faculty2))
  self.assertNotEqual(token_faculty, token_faculty2)

  # 4. Clear any default session cookies from the device client to strictly prove token authorization
  try:
   device.delete_cookie('session')
  except Exception:
   pass

  # 5. Concurrent Student 1 and Student 2 Access from single device
  hdr_stu = {'X-Auth-Token': token_student}
  me_stu = device.get('/api/me', headers=hdr_stu)
  self.assertEqual(me_stu.status_code, 200)
  self.assertEqual(me_stu.json['username'], 'stu_concurrent')
  self.assertEqual(me_stu.json['role'], 'student')

  hdr_stu2 = {'X-Auth-Token': token_student2}
  me_stu2 = device.get('/api/me', headers=hdr_stu2)
  self.assertEqual(me_stu2.status_code, 200)
  self.assertEqual(me_stu2.json['username'], 'stu_second')
  self.assertEqual(me_stu2.json['role'], 'student')

  # Student can access student pipeline
  pipe_stu = device.get('/api/pipeline/student', headers=hdr_stu)
  self.assertEqual(pipe_stu.status_code, 200)
  self.assertEqual(pipe_stu.json['role'], 'student')
  self.assertEqual(len(pipe_stu.json['stages']), 5)
  self.assertIn('progress_pct', pipe_stu.json)
  self.assertIn('next_step', pipe_stu.json)

  # Student is forbidden from faculty/admin endpoints and pipelines
  self.assertEqual(device.get('/api/pipeline/faculty', headers=hdr_stu).status_code, 403)
  self.assertEqual(device.get('/api/pipeline/admin', headers=hdr_stu).status_code, 403)
  self.assertEqual(device.get('/api/users', headers=hdr_stu).status_code, 403)
  self.assertEqual(device.get('/api/audit', headers=hdr_stu).status_code, 403)

  # 6. Concurrent Faculty Access from SAME device at SAME time
  hdr_fac = {'X-Auth-Token': token_faculty}
  me_fac = device.get('/api/me', headers=hdr_fac)
  self.assertEqual(me_fac.status_code, 200)
  self.assertEqual(me_fac.json['username'], 'dr_concurrent')
  self.assertEqual(me_fac.json['role'], 'faculty')

  # Faculty can access faculty pipeline & review queue
  pipe_fac = device.get('/api/pipeline/faculty', headers=hdr_fac)
  self.assertEqual(pipe_fac.status_code, 200)
  self.assertEqual(pipe_fac.json['role'], 'faculty')
  self.assertEqual(len(pipe_fac.json['stages']), 5)
  self.assertIn('pending', pipe_fac.json['metrics'])

  self.assertEqual(device.get('/api/items/skills?status=Pending', headers=hdr_fac).status_code, 200)
  self.assertEqual(device.get('/api/pipeline/admin', headers=hdr_fac).status_code, 403)
  self.assertEqual(device.get('/api/users', headers=hdr_fac).status_code, 403)

  # 7. Concurrent Admin Access from SAME device at SAME time
  hdr_adm = {'Authorization': f'Bearer {token_admin}'}
  me_adm = device.get('/api/me', headers=hdr_adm)
  self.assertEqual(me_adm.status_code, 200)
  self.assertEqual(me_adm.json['username'], 'admin')
  self.assertEqual(me_adm.json['role'], 'admin')

  pipe_adm = device.get('/api/pipeline/admin', headers=hdr_adm)
  self.assertEqual(pipe_adm.status_code, 200)
  self.assertEqual(pipe_adm.json['role'], 'admin')
  self.assertEqual(len(pipe_adm.json['stages']), 5)
  self.assertIn('cats', pipe_adm.json['metrics'])
  self.assertEqual(device.get('/api/users', headers=hdr_adm).status_code, 200)

  # 8. Verify independent token revocation on logout:
  # Logging out Student revokes student token without affecting Faculty or Admin
  logout_stu = device.post('/api/logout', json={}, headers=hdr_stu)
  self.assertEqual(logout_stu.status_code, 200)
  self.assertEqual(device.get('/api/me', headers=hdr_stu).status_code, 401)

  # Faculty and Admin sessions are still 100% active!
  self.assertEqual(device.get('/api/me', headers=hdr_fac).status_code, 200)
  self.assertEqual(device.get('/api/me', headers=hdr_adm).status_code, 200)

 def test_no_seeded_faculty_account(self):
  fresh_dir = tempfile.mkdtemp()
  old_db, old_data = app.DB, app.DATA
  try:
   app.DATA = fresh_dir
   app.DB = os.path.join(fresh_dir, 'ssps.db')
   app.init()
   con = sqlite3.connect(app.DB)
   rows = con.execute('SELECT username, role FROM users').fetchall()
   con.close()
   self.assertEqual(rows, [('admin', 'admin')])
  finally:
   app.DATA, app.DB = old_data, old_db

 def test_token_expiry_and_revocation(self):
  app.init(); c = app.app.test_client(); adm = app.app.test_client()
  def post(client, p, d, token=None):
   h = {'X-Auth-Token': token} if token else {'X-CSRF-Token': client.get('/api/csrf').json['token']}
   return client.post('/api/' + p, json=d, headers=h)

  r_adm = post(adm, 'login', {'username': 'admin', 'password': os.environ['SSPS_ADMIN_PASSWORD']})
  adm_tok = r_adm.json['token']

  r_reg = post(c, 'register', {'username': 'exp_student', 'password': 'Student-Pass-999!', 'full_name': 'Exp Student'})
  self.assertEqual(r_reg.status_code, 200)
  uid = r_reg.json['id']
  tok = r_reg.json['token']

  # Backdate token by 9 hours -> expired
  con = sqlite3.connect(app.DB)
  con.execute("UPDATE auth_tokens SET created_at = datetime('now', '-9 hours') WHERE token = ?", (tok,))
  con.commit()
  con.close()

  try:
   c.delete_cookie('session')
  except Exception:
   pass

  self.assertEqual(c.get('/api/me', headers={'X-Auth-Token': tok}).status_code, 401)
  self.assertEqual(c.post('/api/items/projects', json={'title': 'X'}, headers={'X-Auth-Token': tok}).status_code, 403)

  # Confirm expired row was deleted
  con = sqlite3.connect(app.DB)
  left = con.execute("SELECT COUNT(*) FROM auth_tokens WHERE token = ?", (tok,)).fetchone()[0]
  con.close()
  self.assertEqual(left, 0)

  # Re-login and confirm admin password reset revokes user's tokens
  r_login = post(c, 'login', {'username': 'exp_student', 'password': 'Student-Pass-999!'})
  tok2 = r_login.json['token']
  try:
   c.delete_cookie('session')
  except Exception:
   pass
  self.assertEqual(c.get('/api/me', headers={'X-Auth-Token': tok2}).status_code, 200)
  self.assertEqual(post(adm, f'users/{uid}/reset-password', {'password': 'Reset-Strong-Pass-123!'}, token=adm_tok).status_code, 200)
  self.assertEqual(c.get('/api/me', headers={'X-Auth-Token': tok2}).status_code, 401)

  # Re-login and confirm user deletion revokes tokens
  r_login2 = post(c, 'login', {'username': 'exp_student', 'password': 'Reset-Strong-Pass-123!'})
  tok3 = r_login2.json['token']
  try:
   c.delete_cookie('session')
  except Exception:
   pass
  self.assertEqual(adm.delete(f'/api/users/{uid}', headers={'X-Auth-Token': adm_tok}).status_code, 200)
  self.assertEqual(c.get('/api/me', headers={'X-Auth-Token': tok3}).status_code, 401)

 def test_login_and_register_rate_limiting(self):
  app.init(); c = app.app.test_client()
  csrf = c.get('/api/csrf').json['token']
  for _ in range(5):
   r = c.post('/api/login', json={'username': 'admin', 'password': 'Wrong-Password-123'}, headers={'X-CSRF-Token': csrf})
   self.assertEqual(r.status_code, 401)
  r_limited = c.post('/api/login', json={'username': 'admin', 'password': 'Wrong-Password-123'}, headers={'X-CSRF-Token': csrf})
  self.assertEqual(r_limited.status_code, 429)
  self.assertIn('error', r_limited.json)

  for i in range(5):
   r_reg = c.post('/api/register', json={'username': f'ab', 'password': 'short', 'full_name': ''}, headers={'X-CSRF-Token': csrf})
   self.assertEqual(r_reg.status_code, 400)
  r_reg_limited = c.post('/api/register', json={'username': 'valid_user', 'password': 'Strong-Password-123!', 'full_name': 'Valid'}, headers={'X-CSRF-Token': csrf})
  self.assertEqual(r_reg_limited.status_code, 429)

 def test_public_sharing_and_email_privacy(self):
  app.init(); c = app.app.test_client()
  csrf = c.get('/api/csrf').json['token']
  reg = c.post('/api/register', json={
   'username': 'priv_student',
   'password': 'Privacy-Pass-123!',
   'full_name': 'Privacy Student',
   'email': 'secret.student@university.edu'
  }, headers={'X-CSRF-Token': csrf})
  self.assertEqual(reg.status_code, 200)
  tok = reg.json['token']
  self.assertFalse(reg.json['is_public'])
  self.assertFalse(reg.json['show_email'])

  # Public routes hidden when is_public is off
  self.assertEqual(c.get('/api/public/portfolio/priv_student').status_code, 404)
  self.assertEqual(c.get('/api/public/portfolio/priv_student/pdf').status_code, 404)

  # Turn on public sharing, keep show_email off
  self.assertEqual(c.post('/api/privacy', json={'is_public': True, 'show_email': False}, headers={'X-Auth-Token': tok}).status_code, 200)
  pub = c.get('/api/public/portfolio/priv_student')
  self.assertEqual(pub.status_code, 200)
  self.assertNotIn('email', pub.json['user'])

  def pdf_text(pdf_bytes):
   out = pdf_bytes
   for body in re.findall(b'\nstream\n(.*?)endstream', pdf_bytes, re.S):
    body = body.strip()
    if body.endswith(b'~>'):
     body = body[:-2]
    try:
     out += zlib.decompress(base64.a85decode(body))
    except Exception:
     pass
   return out

  # Confirm email is also absent from public PDF stream
  pdf_off = c.get('/api/public/portfolio/priv_student/pdf')
  self.assertEqual(pdf_off.status_code, 200)
  self.assertNotIn(b'secret.student@university.edu', pdf_text(pdf_off.data))

  # Opt in to show_email -> email appears in JSON and PDF
  self.assertEqual(c.post('/api/privacy', json={'show_email': True}, headers={'X-Auth-Token': tok}).status_code, 200)
  pub2 = c.get('/api/public/portfolio/priv_student')
  self.assertEqual(pub2.status_code, 200)
  self.assertEqual(pub2.json['user'].get('email'), 'secret.student@university.edu')

  pdf_on = c.get('/api/public/portfolio/priv_student/pdf')
  self.assertEqual(pdf_on.status_code, 200)
  self.assertIn(b'secret.student@university.edu', pdf_text(pdf_on.data))

 def test_healthz_and_https_flag(self):
  app.init(); c = app.app.test_client()
  hz = c.get('/healthz')
  self.assertEqual(hz.status_code, 200)
  self.assertEqual(hz.json, {'ok': True})
  self.assertNotIn('Strict-Transport-Security', hz.headers)

  # HSTS is emitted when SSPS_HTTPS=1
  old_https = os.environ.get('SSPS_HTTPS')
  os.environ['SSPS_HTTPS'] = '1'
  try:
   hz_https = c.get('/healthz')
   self.assertIn('Strict-Transport-Security', hz_https.headers)
  finally:
   if old_https is None:
    os.environ.pop('SSPS_HTTPS', None)
   else:
    os.environ['SSPS_HTTPS'] = old_https

  # Startup fails loudly if SSPS_HTTPS=1 and SSPS_SECRET_KEY is missing
  env = os.environ.copy()
  env['SSPS_HTTPS'] = '1'
  env.pop('SSPS_SECRET_KEY', None)
  res = subprocess.run([sys.executable, '-c', 'import app'], env=env, capture_output=True, text=True)
  self.assertNotEqual(res.returncode, 0)
  self.assertIn('SSPS_SECRET_KEY', res.stderr)

if __name__=='__main__': unittest.main()
