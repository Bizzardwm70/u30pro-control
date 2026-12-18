const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha=(x)=>crypto.createHash('sha256').update(x).digest('hex');
function sign(method,pathname,t){const m='minikano'+method+pathname+t;const h=crypto.createHmac('md5',SECRET).update(m).digest();const half=h.length/2;const a=crypto.createHash('sha256').update(h.slice(0,half)).digest();const b=crypto.createHash('sha256').update(h.slice(half)).digest();return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');}
const AUTH=sha('admin').toLowerCase();
async function get(path,qs){const t=String(Date.now());const s=sign('GET',path,t);const r=await fetch('http://192.168.0.1:2333'+path+(qs||''),{headers:{'kano-t':t,'kano-sign':s,'authorization':AUTH}});return {status:r.status,text:await r.text()};}
(async()=>{
 const eps=['/api/baseDeviceInfo','/api/connInfo','/api/version_info','/api/adb_alive'];
 for(const e of eps){const r=await get(e,'');console.log('===',e,r.status,'===\n',r.text.slice(0,1500),'\n');}
 // goform multi_data common status commands
 const cmds=['psw_fail_num_str,login_lock_time','wa_inner_version,cr_version','network_type,sim_status,cell_band,wan_ip_address,mcs,sim_imsi,sim_iccid,netmode_select,roaming_enable,mac_address,product_style,signal,rsrp,rsrq,sinr,cell_id,plmn,apn_name,apn_user,puknumber,pinnumber,sim_number,battery_value,charging_status,usb_state,storage_available,usage,hostname,device_mode,bridgemode,dhcp_enable,firewall_enable,ipv6_enable,dns_mode,mac_filter,ip_filter,network_restrict,lockband_enable,lockband_nr,lockband_lte,bearer_preference,set_time,time_zone,auto_update,ota_status,permanent_mode,login_status,loginfo'];
 const r=await get('/api/goform/goform_get_cmd_process','?isTest=false&multi_data=1&cmd='+encodeURIComponent(cmds[0])+'&_='+Date.now());
 console.log('=== multi login status ===',r.status,r.text.slice(0,800));
})();
