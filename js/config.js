/**
 * ตั้งค่าการเชื่อมต่อระบบ บัวบุญ 235 อุบลราชธานี
 * -------------------------------------------------------------------
 * เมื่อ Deploy Google Apps Script (ไฟล์ gas/Code.gs) เป็น Web App แล้ว
 * ให้นำ URL ที่ลงท้ายด้วย /exec มาวางแทนค่าว่างด้านล่างนี้
 *
 * ตัวอย่าง:
 *   GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbxxxxxxxx/exec',
 *
 * หากยังปล่อยว่าง ระบบจะทำงานในโหมดทดสอบ (Demo Mode) บนเครื่องอัตโนมัติ
 * เพื่อให้คุณทดสอบการจอง สลิป แบบประเมิน และหน้าแอดมินได้ทันที
 */
window.BUABOON_CONFIG = {
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbz9trga04LNErJD090HOwOtZ1tYpfhJNflXSue-YbB00OM6ycPnTzs3Vn2stcNi-W3C/exec',

  EVENT: {
    SYSTEM_NAME: 'บัวบุญ 235 อุบลราชธานี',
    SYSTEM_SUBTITLE: 'ระบบจองกองบุญกล่องตักบาตร ตักบาตรพระ 235 รูป',
    EVENT_TITLE: 'ตักบาตรพระ 235 รูป ฉลอง 235 ปี เมืองอุบลราชธานี',
    EVENT_OCCASION: 'เนื่องในวันครูแห่งชาติ ครั้งที่ 71',
    DATE_TH: 'วันเสาร์ที่ 16 มกราคม 2570',
    DATE_ISO: '2027-01-16T06:00:00+07:00',
    TIME_TH: 'เวลา 06.00 – 08.00 น. (เริ่มพิธีตักบาตร 07.00 น.)',
    VENUE_TH: 'ณ ชั้น 3 สุนีย์ทาวเวอร์ จังหวัดอุบลราชธานี',
    ORGANIZER_PRIMARY: 'สำนักงานศึกษาธิการจังหวัดอุบลราชธานี กระทรวงศึกษาธิการ',
    ORGANIZER_PARTNER: 'ชมรมสร้างสรรค์คนดีศรีอุบล',
    CONTACT_NAME: 'นางสาวชญานิศา พงษ์กิ่ง',
    CONTACT_PHONE: '090-958-9392',
    CONTACT_PHONE_RAW: '0909589392',
  },

  PAYMENT: {
    BANK_NAME: 'SCB • Thai QR Payment (พร้อมเพย์ รับโอนได้ทุกธนาคาร)',
    ACCOUNT_NAME: 'นางสาวชญานิศา พงษ์กิ่ง',
    PROMPTPAY_MASKED: 'x-xxxx-xxxx168-7',
    QR_IMAGE_PATH: 'assets/qr-chayanisa.jpg',
    QR_DOWNLOAD_NAME: 'QR-พร้อมเพย์-ชญานิศา-บัวบุญ235.jpg',
  },

  QUOTA: {
    BIG_MAX: 50,
    BIG_PRICE: 2000,
    SMALL_MAX: 50,
    SMALL_PRICE: 1000,
  },

  SURVEY_QUESTIONS: [
    {
      id: 'q1',
      title: 'ความสะดวกและความเข้าใจง่ายในการใช้งานระบบจองกองบุญ',
      shortLabel: 'ความสะดวกใช้งาน',
    },
    {
      id: 'q2',
      title: 'ความครบถ้วนและชัดเจนของข้อมูลงานตักบาตรและรายละเอียดกองบุญ',
      shortLabel: 'ความชัดเจนข้อมูล',
    },
    {
      id: 'q3',
      title: 'ความสะดวกรวดเร็วในการสแกน QR Code และการแนบสลิปโอนเงิน',
      shortLabel: 'การโอนและแนบสลิป',
    },
    {
      id: 'q4',
      title: 'ความสวยงาม ความเป็นระเบียบ และความเหมาะสมกับงานบุญเมืองอุบลฯ วันครูแห่งชาติ',
      shortLabel: 'ความสวยงาม/เหมาะสม',
    },
    {
      id: 'q5',
      title: 'ความพึงพอใจโดยรวมต่อระบบจองกองบุญกล่องตักบาตร บัวบุญ 235',
      shortLabel: 'ความพึงพอใจโดยรวม',
    },
  ],

  DEMO_ADMIN_PIN: 'ubon235admin',
};
