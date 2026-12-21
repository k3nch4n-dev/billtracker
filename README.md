# billtracker
เอาไว้ tracking บิลตัวเอง
https://k3nch4n-dev.github.io/billtracker/

## เวอร์ชัน 2 (กำลังทดสอบ)

เปิดได้ที่ลิงก์หลัก https://k3nch4n-dev.github.io/billtracker/ (`index.html` โหลดโค้ดจากโฟลเดอร์ `v2/`) ส่วน `/v2/` ส่งต่อมาที่ลิงก์หลัก แอปเดิมย้ายไปอยู่ที่ `v1/index.html` (https://k3nch4n-dev.github.io/billtracker/v1/) ทั้งสองใช้ข้อมูลชุดเดียวกัน (localStorage คีย์เดิม และ data.json เดิม)

- `v2/js/store.js` ข้อมูลและ localStorage (สำรองข้อมูลเดิมไว้ที่ `passbook_backup_before_v2` ตอนเปิดครั้งแรก)
- `v2/js/sync.js` ซิงก์ data.json; ถ้าแก้ทั้งในเครื่องและบน GitHub จะถามก่อน ไม่ทับเอง
- `v2/js/logic/` ส่วนคำนวณล้วน, `v2/js/ui/` ชิ้นส่วนหน้าจอ, `v2/js/screens/` หน้าละไฟล์
- data.json: `{items, history, updatedAt}` เหมือนเดิม + `groups` (วันครบกำหนด/บัตรเครดิตของกลุ่ม) และ `finance`

ทดสอบ: `node --test tests/*.test.mjs`
