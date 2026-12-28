const ACCENTS=['fern','blue','violet','amber','rose'];
const STATUS=['Baru','Ditangani','Menunggu','Selesai'];
const REL=['Prospek','Pelanggan','Langganan'];
const STAFF=['Alya Ramadhan','Rani Wulandari','Dimas Prasetyo','Belum ditugaskan'];
const PAGES={inbox:['Kotak masuk','messages-square'],boards:['Papan Kanban','columns-3'],contacts:['Kontak','users-round'],lists:['Daftar tersimpan','folder'],jump:['Lompat ke','compass'],tasks:['Tugas & janji','calendar-check-2'],shift:['Serah terima','repeat-2'],ops:['Operasi tim','clipboard-list'],ai:['Asisten AI','sparkles'],rules:['Otomasi','workflow'],reports:['Laporan','chart-no-axes-column-increasing'],settings:['Pengaturan','settings-2']};
const pad=v=>String(v).padStart(2,'0');
const demoDay=offset=>new Date(Date.now()+(7+24*offset)*3600000).toISOString().slice(0,10);
const demoDate=demoDay(0);
const CLOCK_FMT=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Jakarta'});
const clockNow=()=>CLOCK_FMT.format(new Date()).replace(':','.');
const makeId=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random().toString(36).slice(2,8);
function baseData(){
 const names=[
 ['Nadia Putri','01','cs','10.42','Ini nomor pesanannya ya, Kak. Mohon dibantu cek 🙏','Pengiriman','Ditangani',0],
 ['Tim Gudang','grp','gd','10.38','Raka: Stok varian sage sudah di-update.','Internal','Ditangani',3],
 ['Bima Saputra','02','cs','10.31','Terima kasih, Kak! Sudah saya terima.','Pesanan','Selesai',1],
 ['Aisyah Rahma','03','pj','10.24','Kalau ambil 20 pcs ada harga khusus?','Penjualan','Baru',2],
 ['Dimas Prasetyo','04','gd','10.16','Label untuk pickup siang sudah siap.','Pengiriman','Menunggu',0],
 ['Citra Lestari','05','cs','10.08','Warna oat masih tersedia, Kak?','Stok','Baru',1],
 ['Fajar Hidayat','06','pj','09.56','Boleh kirimkan katalog terbarunya?','Penjualan','Menunggu',0],
 ['Salsa Nabila','07','cs','09.40','Alamat pengirimannya mau saya ubah.','Pesanan','Ditangani',2],
 ['Ardi Setiawan','08','gd','09.32','Siap untuk dijemput sore ini.','Pengiriman','Selesai',0],
 ['Maya Larasati','09','cs','09.18','Apakah saya bisa menukar ukuran M?','Retur','Baru',1],
 ['Rizal Anwar','10','pj','08.50','Jadwal kunjungan besok masih sesuai.','Penjualan','Ditangani',0],
 ['Tim Penjualan','grp','pj','08.35','Rekap penawaran minggu ini sudah masuk.','Internal','Menunggu',0]
 ];
 const chats=names.map(([name,img,acc,time,last,tag,status,unread],i)=>({id:'c'+i,name,img,acc,time,tag,status,unread,group:img==='grp',star:[0,3,6].includes(i),vip:i===0||i===3,owner:i===0?STAFF[0]:STAFF[[1,2,3,1,0,3,0,1,2,3,1][i-1]],rel:REL[[2,0,1,0,1,0,1,1,1,1,2,0][i]],phone:img==='grp'?'':`+62 812 •••• ${[4821,0,1308,4428,'0123',9271,1440,2901,8663,7590,2104,0][i]}`,order:i===0?'NS-1042':i%3===2?'NS-'+(1051+i):'',tags:[tag],draft:'',aiMode:img==='grp'?'Mati':'Bantu admin',notes:i===0?[{text:'Pelanggan meminta kabar pengiriman hari ini.',who:'Alya',time:'10.35'}]:[],pins:[],log:[{text:'Percakapan masuk ke '+status.toLowerCase(),time}],messages:i===0?[
 {id:'m1',kind:'in',text:'Halo, Kak! Mau tanya status pengiriman pesanan saya kemarin, ya.',time:'10.32'},
 {id:'m2',kind:'out',text:'Halo, Kak Nadia! Tentu, boleh kirim nomor pesanannya? Saya bantu cek dulu, ya.',time:'10.35'},
 {id:'m3',kind:'in',text:last,time:'10.42',ref:'NS-1042'}]:[
 {id:'seed'+i,kind:'in',text:last,time}]}));
 return {ver:3,accounts:[{id:'cs',name:'CS Utama',icon:'headset',tone:'fern',online:true},{id:'gd',name:'Gudang',icon:'warehouse',tone:'blue',online:true},{id:'pj',name:'Penjualan',icon:'shopping-bag',tone:'violet',online:true}],chats,tasks:[
 {id:'t1',text:'Konfirmasi resi pesanan NS-1042',chat:'c0',owner:STAFF[0],due:demoDate+'T14:00',done:false},
 {id:'t2',text:'Cek stok varian sage',chat:'c1',owner:STAFF[2],due:demoDay(-1)+'T13:30',done:false},
 {id:'t3',text:'Tindak lanjuti penawaran grosir',chat:'c3',owner:STAFF[1],due:demoDay(1)+'T09:00',done:false},
 {id:'t4',text:'Verifikasi bukti terima pelanggan',chat:'c2',owner:STAFF[0],due:demoDate+'T09:00',done:true}],
 rules:[{id:'r1',name:'Tandai pertanyaan resi',account:'cs',scope:'Chat pribadi',keyword:'resi',action:'Labeli Pengiriman',on:true},
 {id:'r2',name:'Sambutan pelanggan penjualan',account:'pj',scope:'Chat pribadi',keyword:'halo',action:'Balas cepat',reply:'Halo, terima kasih sudah menghubungi tim Penjualan. Ada yang bisa kami bantu?',on:false},
 {id:'r3',name:'Tugas cek stok dari Gudang',account:'gd',scope:'Grup',keyword:'cek stok',action:'Buat tugas',on:true}],
 handovers:[{id:'h1',from:chats[4].owner,to:STAFF[0],chat:'c4',text:'Label sudah dicetak. Pastikan pickup sore terkonfirmasi.',done:false}],
 snippets:[{key:'/resi',text:'Halo, Kak {nama}. Saya cek pengiriman untuk pesanan {pesanan} dan akan mengabari Kakak setelah ada konfirmasi.'},{key:'/alamat',text:'Kak {nama}, boleh konfirmasi alamat lengkap beserta kode pos pengiriman?'},{key:'/followup',text:'Halo, Kak {nama}. Saya ingin menindaklanjuti percakapan kita sebelumnya.'}],
 tools:[{key:'cari_pesan',on:true},{key:'buat_draf',on:true},{key:'lihat_tugas',on:true}],noticesRead:false,aiHistory:{},prefs:{name:STAFF[0],workspace:'Nusa Studio'},seen:[]};
}

