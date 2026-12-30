# billtracker
เอาไว้ tracking บิลตัวเอง
https://k3nch4n-dev.github.io/billtracker/

## เวอร์ชัน 2 (กำลังทดสอบ)

เปิดได้ที่ลิงก์หลัก https://k3nch4n-dev.github.io/billtracker/ (`index.html` โหลดโค้ดจากโฟลเดอร์ `v2/`) ส่วน `/v2/` ส่งต่อมาที่ลิงก์หลัก แอปเดิมย้ายไปอยู่ที่ `v1/index.html` (https://k3nch4n-dev.github.io/billtracker/v1/) ทั้งสองใช้ข้อมูลชุดเดียวกัน (localStorage คีย์เดิม และ data.json เดิม)

- `v2/js/store.js` ข้อมูลและ localStorage (สำรองข้อมูลเดิมไว้ที่ `passbook_backup_before_v2` ตอนเปิดครั้งแรก)
- `v2/js/sync.js` ซิงก์ data.json; ถ้าแก้ทั้งในเครื่องและบน GitHub จะถามก่อน ไม่ทับเอง
- `v2/js/logic/` ส่วนคำนวณล้วน, `v2/js/ui/` ชิ้นส่วนหน้าจอ, `v2/js/screens/` หน้าละไฟล์
- data.json: `{items, history, updatedAt}` เหมือนเดิม + `groups` (วันครบกำหนด/บัตรเครดิต/ไม่นับในยอดรวม `excluded` ของกลุ่ม; ตั้งรายบิลได้ที่ `items[].excluded`) และ `finance`
- วันครบกำหนด: `due` คือวันของทุกเดือน `items[].dueMonth` (`YYYY-MM`) คือเดือนของรอบนี้ ปิดรอบแล้วเลื่อนไปเดือนถัดไป ถ้าไม่มี แอปเดาจากวันนี้
- กลุ่มที่เป็นบัตรเครดิต: วันของบิลคือวันตัดบัตร พ้นวันนั้นขึ้นว่า "ตัดบัตรแล้ว" และไปรวมจ่ายในวันครบกำหนดของกลุ่ม (ดู `payDays` ใน `v2/js/logic/dates.js`)

- ลำดับปิดหนี้ในหน้าการเงิน: `v2/js/logic/payoff.js` ข้อมูลอยู่ที่ `finance.debts` `finance.extra` (โปะเพิ่ม) `finance.living` (ค่ากินใช้) ยอดลดเองทุกเดือนตามค่างวด
- รูปสรุปบิลของกลุ่มที่ไม่นับในยอดรวม (ปุ่ม "เซฟรูปสรุป"): ข้อมูลดู `v2/js/logic/summary.js` วาดด้วย canvas ใน `v2/js/ui/summary-image.js`
- หน้าตาตาม design system "BillTracker" ค่าสี ฟอนต์ ระยะ อยู่ที่ `v2/css/tokens.css`
- หน้าหลักสลับ รายการ/ปฏิทิน: วันของบิลดู `v2/js/logic/calendar.js` หน้าตาดู `v2/js/screens/calendar.js` กระดาษพลิกดู `v2/js/ui/paper.js`
- การสั่นบน iPhone ใช้สวิตช์โปร่งใส: ปุ่มกดดู `v2/js/ui/haptics.js` เลื่อนเพื่อจ่ายดู `v2/js/ui/slide.js`

ทดสอบ: `node --test tests/*.test.mjs`

## แจ้งเตือนในแอป (Web Push)

- `v2/js/push.js` ปุ่มเปิด/ทดสอบ/ปิดแจ้งเตือนในหน้าตั้งค่า เขียนเครื่องที่เปิดไว้ลง `push-subscriptions.json` ใน repo ข้อมูล ด้วย token ซิงก์เดิม
- `sw.js` รับแจ้งเตือนและพาไปหน้ากลุ่มเมื่อแตะ
- iPhone ต้องเปิดจากไอคอนบนหน้าจอโฮม (iOS 16.4 ขึ้นไป) ตัวส่งอยู่ใน GitHub Actions ของ billtracker-data
