# billtracker
เอาไว้ tracking บิลตัวเอง
https://k3nch4n-dev.github.io/billtracker/

## เวอร์ชัน 2 (กำลังทดสอบ)

อยู่ในโฟลเดอร์ `v2/` เปิดได้ที่ https://k3nch4n-dev.github.io/billtracker/v2/ ใช้ข้อมูลชุดเดียวกับแอปเดิม (localStorage คีย์เดิม และ data.json เดิม)

- `v2/js/store.js` ข้อมูลและ localStorage (สำรองข้อมูลเดิมไว้ที่ `passbook_backup_before_v2` ตอนเปิดครั้งแรก)
- `v2/js/sync.js` ซิงก์ data.json; ถ้าแก้ทั้งในเครื่องและบน GitHub จะถามก่อน ไม่ทับเอง
- `v2/js/logic/` ส่วนคำนวณล้วน, `v2/js/ui/` ชิ้นส่วนหน้าจอ, `v2/js/screens/` หน้าละไฟล์
- data.json: `{items, history, updatedAt}` เหมือนเดิม + `groups` (วันครบกำหนด/บัตรเครดิตของกลุ่ม) และ `finance`

ทดสอบ: `node --test tests/*.test.mjs`
