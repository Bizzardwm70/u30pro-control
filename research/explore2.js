const crypto=require('crypto');
const S='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function sign(m,p,t){const h=crypto.createHmac('md5',S).update('minikano'+m+p+t).digest();const k=h.length/2;return crypto.createHash('sha256').update(Buffer.concat([crypto.createHash('sha256').update(h.slice(0,k)).digest(),crypto.createHash('sha256').update(h.slice(k)).digest()])).digest('hex');}
const A=sha('admin').toLowerCase();
async function get(qs){const t=String(Date.now());const p='/api/goform/goform_get_cmd_process';const r=await fetch('http://192.168.0.1:2333'+p+qs,{headers:{'kano-t':t,'kano-sign':sign('GET',p,t),'authorization':A}});return {s:r.status,t:await r.text()};}
(async()=>{
 const qs=[
  '?multi_data=1&isTest=false&cmd=network_type,signal,rsrp,rsrq,sinr,cell_id,plmn,apn_name,sim_status,sim_iccid,sim_imsi,wan_ip_address,ipv6_wan_ipaddr,roaming_enable,network_restrict,bearer_preference,cell_band,netmode_select,device_mode',
  '?multi_data=1&isTest=false&cmd=battery_value,battery_vol_percent,battery_status,charging_status,current_now,voltage_now,usb_state,storage_available,hostname,mac_address,software_version,firmware_version,product_style,wan_ip_address',
  '?multi_data=1&isTest=false&cmd=sms_data_total&page=0&data_per_page=10&mem_store=1&order_by=10&isTest=false',
  '?multi_data=1&isTest=false&cmd=loginfo',
 ];
 for(const q of qs){const r=await get(q);console.log('===',q.slice(0,80),'status',r.s,'===\n',r.t.slice(0,1200),'\n');}
})();
