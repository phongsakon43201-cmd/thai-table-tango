# Thai Table Tango

สร้างเว็บแอปพลิเคชันระบบจองโต๊ะร้านอาหารภาษาไทย พร้อมเชื่อมต่อฐานข้อมูลหลังบ้าน (Database) แบบเรียลไทม์ เพื่อให้ผู้ใช้ทุกคนเห็นสถานะโต๊ะตรงกันทันที

รายละเอียดฟังก์ชัน:

1. แบ่งพื้นที่ร้านเป็น 3 โซน ได้แก่ โซนห้องแอร์ (zone: "indoor"), โซนสวนด้านนอก (zone: "outdoor") และโซนห้องส่วนตัว (zone: "vip") โซนละ 6 โต๊ะ (หมายเลขโต๊ะ 1 ถึง 6 ในแต่ละโซน) รวม 18 โต๊ะ โดยระบุความจุที่นั่งของแต่ละโต๊ะ (เช่น 2, 4 หรือ 6 ที่นั่ง)

2. ด้านบนแสดงสรุปจำนวนโต๊ะว่างทั้งหมด และมีแท็บให้กดสลับดูแต่ละโซนพร้อมจำนวนโต๊ะว่างของโซนนั้น

3. แสดงแผนผังโต๊ะชัดเจน: โต๊ะว่างแสดงสีเขียวพร้อมจำนวนที่นั่ง โต๊ะที่ถูกจองแล้วแสดงสีแดงพร้อมชื่อเล่นผู้จองและจำนวนลูกค้า

4. เมื่อกดที่โต๊ะว่าง ให้เปิดหน้าต่างกรอก "ชื่อเล่น" และ "จำนวนลูกค้า" เพื่อยืนยันการจองและบันทึกลงฐานข้อมูลทันที

5. เมื่อกดที่โต๊ะที่จองแล้ว ให้เปิดหน้าต่างสำหรับยกเลิก/คืนโต๊ะ โดยต้องกรอก "ชื่อเล่น" ให้ตรงกับผู้จองจึงจะยกเลิกได้

6. ออกแบบ UI โทนอบอุ่น น่าใช้งาน เหมือนร้านอาหารสมัยใหม่ รองรับทั้งคอมพิวเตอร์และมือถือ

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/51ff2eff-2a0b-4de6-9d6f-c7c3290478e6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
