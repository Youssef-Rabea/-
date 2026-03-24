// Frontend behavior: sample data, charts, interactivity, booking & branches map
// Version2 — محدث: إدارة حالة الجلسة في الشريط (Navbar) وإظهار المستخدم المسجل

document.addEventListener('DOMContentLoaded', function(){

  // ===== Navbar auth UI =====
  function getAuth(){
    return JSON.parse(localStorage.getItem('authUser') || sessionStorage.getItem('authUser') || 'null');
  }
  
  function clearAuth(){
    localStorage.removeItem('authUser');
    sessionStorage.removeItem('authUser');
  }
  
  // Save user data after login (to be called from login page)
  window.setAuthUser = function(userData, rememberMe = false) {
    const user = {
      name: userData.name || userData.email,
      email: userData.email,
      bloodType: userData.bloodType || 'غير محدد',
      joinDate: userData.joinDate || new Date().toLocaleDateString('ar-EG'),
      donations: userData.donations || 0,
      points: userData.points || 0
    };
    
    if (rememberMe) {
      localStorage.setItem('authUser', JSON.stringify(user));
    } else {
      sessionStorage.setItem('authUser', JSON.stringify(user));
    }
    
    // Update navbar
    renderNavbarAuth();
  };
  
  function renderNavbarAuth(){
    const auth = getAuth();
    const loginBtn = document.getElementById('loginBtn');
    if(!loginBtn) return;
    
    if(auth){
      // replace login button with dropdown showing user name and profile/logout
      const wrapper = document.createElement('div');
      wrapper.className = 'dropdown';
      wrapper.innerHTML = `<button class="btn btn-light btn-sm dropdown-toggle" id="userMenuBtn" data-bs-toggle="dropdown" aria-expanded="false">${escapeHtml(auth.name || auth.email)}</button>
        <ul class="dropdown-menu dropdown-menu-end" aria-labelledby="userMenuBtn">
          <li><a class="dropdown-item" href="profile.html" id="profileMenuItem">الملف الشخصي</a></li>
          <li><a class="dropdown-item" href="#" id="logoutNav">تسجيل خروج</a></li>
        </ul>`;
      loginBtn.replaceWith(wrapper);
      
      document.getElementById('logoutNav')?.addEventListener('click', (e)=>{
        e.preventDefault();
        clearAuth();
        location.reload();
      });
      
      // Optional: Add click handler for profile menu item to ensure it works
      document.getElementById('profileMenuItem')?.addEventListener('click', function(e) {
        // This just allows the link to work normally to profile.html
        // No need to prevent default
      });
      
    } else {
      // ensure login button links to login page
      loginBtn.addEventListener('click', ()=> { 
        window.location.href = 'login.html'; 
      });
    }
  }

  // sanitize helper
  function escapeHtml(str){
    if(!str && str!==0) return '';
    return String(str).replace(/[&<>"']/g, function(m){ 
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[m]; 
    });
  }

  // call initially to render navbar correctly
  renderNavbarAuth();

  // ===== sample data (localStorage-backed) =====
  if(!localStorage.getItem('inventory')){
    localStorage.setItem('inventory', JSON.stringify([
      {type:'O+', units:120, expiry:'2026-05-10'},
      {type:'A+', units:18, expiry:'2026-04-01'},
      {type:'B+', units:12, expiry:'2026-03-28'},
      {type:'AB+', units:40, expiry:'2026-06-15'},
      {type:'O-', units:8, expiry:'2026-03-20'}
    ]));
  }
  
  if(!localStorage.getItem('leaders')){
    localStorage.setItem('leaders', JSON.stringify([
      {name:'أحمد محمد', email:'ahmed@example.com', blood:'O+', donations:45, points:2250},
      {name:'فاطمة علي', email:'fatma@example.com', blood:'A+', donations:38, points:1900},
      {name:'محمد سالم', email:'mohamed@example.com', blood:'B+', donations:32, points:1600}
    ]));
  }
  
  if(!localStorage.getItem('bookings')) localStorage.setItem('bookings', JSON.stringify([]));
  if(!localStorage.getItem('recentActivity')) localStorage.setItem('recentActivity', JSON.stringify([]));

  // ===== helpers =====
  function qs(sel){ return document.querySelector(sel) }
  function qsa(sel){ return Array.from(document.querySelectorAll(sel)) }
  function nowLabel(){ return new Date().toLocaleString('ar-EG'); }
  function pushRecent(msg){ 
    const arr = JSON.parse(localStorage.getItem('recentActivity')||'[]'); 
    arr.unshift({msg, time: nowLabel()}); 
    localStorage.setItem('recentActivity', JSON.stringify(arr)); 
    renderRecent(); 
  }

  // ===== KPI animation =====
  function animateNumber(el, to, duration=800){
    const start = 0;
    const startTime = performance.now();
    function step(now){
      const p = Math.min((now - startTime)/duration, 1);
      const val = Math.floor(start + (to - start) * p);
      el.textContent = val.toLocaleString('ar-EG');
      if(p<1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ===== inventory helpers =====
  function getInventory(){ return JSON.parse(localStorage.getItem('inventory')||'[]') }
  function setInventory(data){ localStorage.setItem('inventory', JSON.stringify(data)) }

  function renderInventoryTable(){
    const rows = getInventory();
    const tbody = qs('#inventoryTableBody');
    if(!tbody) return;
    tbody.innerHTML = '';
    rows.forEach((r, idx)=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.type}</td>
                       <td>${r.units}</td>
                       <td>${r.expiry || '-'}</td>
                       <td><button class="btn btn-sm btn-danger" data-idx="${idx}">حذف</button></td>`;
      tbody.appendChild(tr);
    });
    qsa('#inventoryTableBody button').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const i = parseInt(btn.getAttribute('data-idx'),10);
        if(!confirm('تأكيد الحذف؟')) return;
        const arr = getInventory(); arr.splice(i,1); setInventory(arr); renderInventoryTable(); renderLowStock(); renderKPIs();
      });
    });
  }

  function renderLowStock(){
    const arr = getInventory();
    const low = arr.filter(x => (parseInt(x.units||0,10) || 0) < 20);
    const container = qs('#lowStockList');
    if(!container) return;
    container.innerHTML = '';
    if(low.length===0){
      container.innerHTML = '<div class="text-muted">لا توجد أصناف منخفضة حالياً.</div>';
      return;
    }
    low.forEach(item=>{
      const el = document.createElement('div');
      el.className = 'list-group-item';
      el.innerHTML = `<div>${item.type} <div class="text-muted" style="font-size:12px">${item.expiry||'بدون انتهاء'}</div></div>
                      <div><span class="badge bg-danger">${item.units}</span></div>`;
      container.appendChild(el);
    });
  }

  // ===== recent activities & leaderboard =====
  function renderRecent(){
    const recent = JSON.parse(localStorage.getItem('recentActivity')||'[]');
    const ul = qs('#recentList'); if(!ul) return;
    ul.innerHTML = '';
    const list = recent.length ? recent.slice(0,10) : [];
    if(list.length===0) { ul.innerHTML = '<div class="text-muted">لا توجد أنشطة حالية.</div>'; return; }
    list.forEach(r=>{
      const li = document.createElement('li');
      li.className = 'mb-2';
      li.innerHTML = `<div>${r.msg}</div><small class="text-muted">${r.time}</small>`;
      ul.appendChild(li);
    });
  }

  function renderLeaderboard(){
    const data = JSON.parse(localStorage.getItem('leaders')||'[]');
    const body = qs('#leaderboardBody'); if(!body) return;
    body.innerHTML = '';
    data.forEach((p,i)=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${i+1}</td><td>${escapeHtml(p.name)}</td><td>${p.blood}</td><td>${p.donations}</td><td>${p.points}</td>`;
      body.appendChild(tr);
    });
  }

  // ===== KPIs =====
  function renderKPIs(){
    const inv = getInventory();
    const totalUnits = inv.reduce((s,x)=> s + (parseInt(x.units||0,10) || 0), 0);
    const donors = (JSON.parse(localStorage.getItem('leaders')||'[]')).length * 1000;
    const requests = 342;
    const lives = 125000;

    if(qs('#kpi-stock')) animateNumber(qs('#kpi-stock'), totalUnits);
    if(qs('#kpi-donors')) animateNumber(qs('#kpi-donors'), donors);
    if(qs('#kpi-requests')) animateNumber(qs('#kpi-requests'), requests);
    if(qs('#kpi-lives')) animateNumber(qs('#kpi-lives'), lives);
  }

  // ===== Charts (Chart.js) =====
  let donationChart=null, bloodTypeChart=null;
  function initCharts(){
    const dctx = qs('#donationChart')?.getContext('2d');
    if(dctx){
      const data = { labels:['يناير','فبراير','مارس','ابريل','مايو','يونيو'], datasets:[{ label:'التبرعات', data:[120,150,180,165,200,220], borderColor:'#e74c3c', backgroundColor:'rgba(231,76,60,0.08)', fill:true, tension:0.3 }]};
      donationChart = new Chart(dctx, { type:'line', data, options:{ responsive:true, plugins:{legend:{display:false}}}});
    }
    const bctx = qs('#bloodTypeChart')?.getContext('2d');
    if(bctx){
      const data = { labels:['O+','A+','B+','AB+','O-'], datasets:[{ data:[420,340,380,210,60], backgroundColor:['#e74c3c','#f39c12','#3498db','#9b59b6','#16a085'] }]};
      bloodTypeChart = new Chart(bctx, { type:'doughnut', data, options:{ responsive:true, plugins:{legend:{display:false}}}});
      const legend = qs('#bloodLegend');
      if(legend) legend.innerHTML = data.labels.map((l,i)=>`<div style="font-size:14px;margin-bottom:6px"><span style="display:inline-block;width:12px;height:12px;background:${data.datasets[0].backgroundColor[i]};margin-left:8px;border-radius:2px"></span> <strong>${l}</strong> — ${data.datasets[0].data[i]}</div>`).join('');
    }
  }

  // ===== export low stock CSV =====
  function exportLowCSV(){
    const low = getInventory().filter(x => (parseInt(x.units||0,10)||0) < 20);
    if(low.length===0){ alert('لا توجد عناصر منخفضة للتصدير'); return; }
    const rows=[['الفئة','الوحدات','انتهاء']];
    low.forEach(r=> rows.push([r.type, r.units, r.expiry || '']));
    const csv = rows.map(r=> r.map(c=> `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `low_stock_${new Date().toISOString().slice(0,10)}.csv`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  // ===== Booking: calendar, time slots, saving bookings =====
  const times = ['09:00','09:30','10:00','10:30','11:00','14:00','14:30','15:00','15:30','16:00'];
  let selectedDate = null;
  let selectedTime = null;

  function generateCalendar(){
    const calendar = qs('#calendar');
    if(!calendar) return;
    calendar.innerHTML = '';
    const today = new Date();
    const year = today.getFullYear(), month = today.getMonth();
    const daysInMonth = new Date(year, month+1, 0).getDate();
    for(let d=1; d<=daysInMonth; d++){
      const btn = document.createElement('button');
      btn.type='button';
      btn.className = 'calendar-day available';
      btn.textContent = d;
      btn.setAttribute('aria-label', `اليوم ${d}`);
      btn.addEventListener('click', ()=>{
        qsa('.calendar-day').forEach(x=>x.classList.remove('selected'));
        btn.classList.add('selected');
        selectedDate = `${d} ${monthName(month)} ${year}`;
        if(qs('#selectedDate')) qs('#selectedDate').textContent = selectedDate;
      });
      calendar.appendChild(btn);
    }
  }
  function monthName(m){ return ['يناير','فبراير','مارس','ابريل','مايو','يونيو','يوليو','اغسطس','سبتمبر','اكتوبر','نوفمبر','ديسمبر'][m] }

  function generateTimeSlots(){
    const container = qs('#timeSlots'); if(!container) return;
    container.innerHTML = '';
    times.forEach(t=>{
      const el = document.createElement('div');
      el.className = 'time-slot';
      el.textContent = t;
      el.addEventListener('click', ()=>{
        qsa('.time-slot').forEach(x=>x.classList.remove('selected'));
        el.classList.add('selected');
        selectedTime = t;
        if(qs('#selectedTime')) qs('#selectedTime').textContent = t;
      });
      container.appendChild(el);
    });
  }

  // render bookings list
  function renderBookings(){
    const list = JSON.parse(localStorage.getItem('bookings')||'[]');
    const ul = qs('#bookingsList'); if(!ul) return;
    ul.innerHTML = '';
    if(list.length===0){ ul.innerHTML = '<div class="text-muted">لا توجد حجوزات مسجَّلة لديك.</div>'; return; }
    list.forEach(b=>{
      const li = document.createElement('li');
      li.className = 'mb-2';
      li.innerHTML = `<div><strong>${escapeHtml(b.name)}</strong> — ${escapeHtml(b.branch)}</div><small class="text-muted">${escapeHtml(b.date)} ${escapeHtml(b.time)} — ${escapeHtml(b.created)}</small>`;
      ul.appendChild(li);
    });
  }

  // open booking modal with summary
  qs('#openBookingModal')?.addEventListener('click', ()=>{
    if(!selectedDate || !selectedTime){ alert('الرجاء اختيار التاريخ والوقت أولاً'); return; }
    const branch = qs('#bookingBranch').value;
    if(qs('#bookingSummary')) qs('#bookingSummary').textContent = `التاريخ: ${selectedDate} — الوقت: ${selectedTime} — الفرع: ${branch}`;
    new bootstrap.Modal(qs('#bookingModal')).show();
  });

  // booking form submit
  qs('#bookingForm')?.addEventListener('submit', function(e){
    e.preventDefault();
    const name = qs('#bookingName').value.trim();
    const email = qs('#bookingEmail').value.trim();
    if(!name || !email){ alert('الاسم والبريد مطلوبان'); return; }
    const branch = qs('#bookingBranch').value;
    const bookings = JSON.parse(localStorage.getItem('bookings')||'[]');
    const booking = { name, email, branch, date: selectedDate, time: selectedTime, created: nowLabel() };
    bookings.unshift(booking);
    localStorage.setItem('bookings', JSON.stringify(bookings));
    new bootstrap.Modal(qs('#bookingModal')).hide();
    renderBookings();
    pushRecent(`تم حجز موعد لـ ${name} بتاريخ ${selectedDate} - ${selectedTime} (${branch})`);
    alert('تم تسجيل الحجز بنجاح');
    qs('#bookingForm').reset();
  });

  // ===== Branches: Leaflet map + list =====
  const branches = [
    {name:'الفرع الرئيسي - وسط البلد', coords:[30.0444,31.2357], phone:'16000'},
    {name:'فرع التحرير', coords:[30.0485,31.2336], phone:'16001'},
    {name:'فرع المقطم', coords:[30.0060,31.2661], phone:'16002'},
    {name:'فرع الإسكندرية', coords:[31.2001,29.9187], phone:'16003'},
    {name:'فرع المنصورة', coords:[31.0409,31.3785], phone:'16004'}
  ];

  function initBranchesMap(){
    const el = qs('#branchesMap'); if(!el || typeof L === 'undefined') return;
    const map = L.map(el).setView([30.0444,31.2357], 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution:'© OpenStreetMap contributors' }).addTo(map);

    const markers = [];
    branches.forEach((b, i)=>{
      const mk = L.marker(b.coords).addTo(map).bindPopup(`<strong>${escapeHtml(b.name)}</strong><br/>${escapeHtml(b.phone)}<br/><button class="btn btn-sm btn-primary" onclick="window.open('https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.name)}','_blank')">اتجاهات</button>`);
      mk.on('click', ()=> {
        pushRecent(`شاهدت موقع ${b.name}`);
      });
      markers.push(mk);
    });
    const group = L.featureGroup(markers);
    map.fitBounds(group.getBounds().pad(0.5));

    // render list
    const listContainer = qs('#branchesList'); if(!listContainer) return;
    listContainer.innerHTML = '';
    branches.forEach(b=>{
      const col = document.createElement('div');
      col.className = 'col-md-4';
      col.innerHTML = `<div class="branch-item p-2"><strong>${escapeHtml(b.name)}</strong><div class="text-muted">${escapeHtml(b.phone)}</div><div class="mt-2"><button class="btn btn-sm btn-outline-primary btn-directions" data-name="${escapeHtml(b.name)}"><i class="fas fa-map me-1"></i> اتجاهات</button></div></div>`;
      listContainer.appendChild(col);
    });
    // directions buttons
    qsa('.btn-directions').forEach(btn=>{
      btn.addEventListener('click', ()=> {
        const name = btn.getAttribute('data-name');
        window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(name)}`, '_blank');
      });
    });
  }

  // ===== UI events =====
  qs('#searchBtn')?.addEventListener('click', ()=>{
    const blood = qs('#filterBlood').value || 'كل الفئات';
    const branch = qs('#filterBranch').value || 'كل الفروع';
    alert(`نتائج البحث: فئة=${blood}، فرع=${branch}`);
  });

  qs('#openDonateBtn')?.addEventListener('click', ()=> new bootstrap.Modal(qs('#donateModal')).show());
  qs('#exportLowBtn')?.addEventListener('click', exportLowCSV);

  qs('#addInventoryBtn')?.addEventListener('click', ()=>{
    const type = prompt('الفئة (مثال O+):');
    const units = prompt('الوحدات (رقم):');
    const expiry = prompt('تاريخ الانتهاء (YYYY-MM-DD):', '');
    if(!type || !units) return alert('مطلوب نوع ومقدار الوحدات');
    const arr = getInventory(); arr.unshift({type, units: parseInt(units,10)||0, expiry}); setInventory(arr);
    renderInventoryTable(); renderLowStock(); renderKPIs(); pushRecent(`أضيف ${units} وحدة من ${type} للمخزون`);
  });

  qs('#darkModeBtn')?.addEventListener('click', ()=>{
    document.body.classList.toggle('dark-mode');
  });

  qs('#exportLowBtn')?.addEventListener('click', exportLowCSV);
  qs('#refreshDashboard')?.addEventListener('click', ()=> { renderKPIs(); if(donationChart) donationChart.update(); if(bloodTypeChart) bloodTypeChart.update(); });

  // ===== initial render =====
  generateCalendar();
  generateTimeSlots();
  renderInventoryTable();
  renderLowStock();
  renderRecent();
  renderLeaderboard();
  renderKPIs();
  initCharts();
  initBranchesMap();
  renderBookings();
   
});