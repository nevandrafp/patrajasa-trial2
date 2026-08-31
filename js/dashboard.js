/* =========================================================================
   DASHBOARD
   NOTE: merchant data below is still mock data — connect to your own
   backend/API (e.g. the BDS system) for real figures.
   ========================================================================= */
const kpis=[
  {icon:'home',label:'Merchant Aktif',value:'654',delta:'+7% dari bulan lalu',up:true},
  {icon:'user-plus',label:'Merchant Baru',value:'45',delta:'+6% dari bulan lalu',up:true},
  {icon:'alert-triangle',label:'Perlu Perhatian',value:'20',delta:'+3 dari bulan lalu',up:false},
  {icon:'message-circle',label:'Keluhan Aktif',value:'12',delta:'-2 dari bulan lalu',up:true},
  {icon:'receipt',label:'Total Transaksi',value:'674',delta:'-5% dari bulan lalu',up:false},
  {icon:'wallet',label:'Revenue',value:'Rp 243 M',delta:'+2% dari bulan lalu',up:true},
];
document.getElementById('kpiRow').innerHTML = kpis.map(k=>`
  <div class="card p-4 flex-1" style="min-width:150px">
    <div class="flex items-center gap-2 text-[#5B6478] text-xs mb-2"><i data-lucide="${k.icon}" class="w-4 h-4"></i>${k.label}</div>
    <div class="text-2xl font-bold text-[#101828] mb-1">${k.value}</div>
    <div class="flex items-center gap-1 text-xs font-semibold" style="color:${k.up?'#16A34A':'#DC2626'}">
      <i data-lucide="${k.up?'trending-up':'trending-down'}" class="w-3 h-3"></i>${k.delta}
    </div>
  </div>`).join('');
lucide.createIcons(); // re-scan: KPI cards above were inserted after the initial createIcons() call

const merchants=[
  {name:'Meo Store',lokasi:'Jakarta',cabang:'KCP Patrajasa',status:'Active',pendapatan:'Rp 12M',transaksi:154,terakhir:'2026-04-24'},
  {name:'Sophia Shop',lokasi:'Jakarta',cabang:'KCP Telkom Landmark Tower',status:'Pending',pendapatan:'Rp 10M',transaksi:123,terakhir:'2026-04-23'},
  {name:'Harrison Market',lokasi:'Jakarta',cabang:'KCP Sopo Del Tower',status:'Active',pendapatan:'Rp 5.3M',transaksi:100,terakhir:'2026-04-19'},
  {name:'Bennett Retail',lokasi:'Jakarta',cabang:'KCP Warung Buncit Raya',status:'Inactive',pendapatan:'Rp 2M',transaksi:97,terakhir:'2026-03-23'},
];
const statusColor={Active:['#DCFCE7','#15803D'],Pending:['#FEF9C3','#A16207'],Inactive:['#FEE2E2','#B91C1C']};
document.querySelector('#merchantTable tbody').innerHTML = merchants.map(m=>{
  const bg=statusColor[m.status][0], text=statusColor[m.status][1];
  return `<tr class="border-t border-[#F0F2F6]">
    <td class="py-3 px-2 font-semibold text-[#101828]">${m.name}</td>
    <td class="py-3 px-2 text-[#475467]">${m.lokasi}</td>
    <td class="py-3 px-2 text-[#475467]">${m.cabang}</td>
    <td class="py-3 px-2"><span class="pill" style="background:${bg};color:${text}">${m.status}</span></td>
    <td class="py-3 px-2 text-[#475467]">${m.pendapatan}</td>
    <td class="py-3 px-2 text-[#475467]">${m.transaksi}</td>
    <td class="py-3 px-2 text-[#475467]">${m.terakhir}</td>
  </tr>`;
}).join('');

new Chart(document.getElementById('keluhanChart'), {
  type:'line',
  data:{ labels:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    datasets:[{ data:[10,5,3,7,12,11,6,3,2,4,7,5], borderColor:'#0B1B45', backgroundColor:'#0B1B45', tension:0.4, pointRadius:4 }]},
  options:{ plugins:{legend:{display:false}}, scales:{ y:{beginAtZero:true, grid:{color:'#EEF0F5'}}, x:{grid:{display:false}} } }
});
new Chart(document.getElementById('levelChart'), {
  type:'doughnut',
  data:{ labels:['Level 1','Level 2','Level 3','Level 4','Level 5'],
    datasets:[{ data:[30,55,80,170,319], backgroundColor:['#DC2626','#F5941E','#FACC15','#86EFAC','#16A34A'], borderWidth:0 }]},
  options:{ plugins:{legend:{position:'bottom', labels:{boxWidth:8, font:{size:11}}}}, cutout:'65%' }
});
