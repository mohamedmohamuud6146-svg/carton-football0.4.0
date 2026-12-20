import { getActivePatchTuning } from '../services/patchLoader';

export type CommentaryEvent =
  | 'KICKOFF'
  | 'PASS'
  | 'LONG_PASS'
  | 'TIKI_TAKA'
  | 'ATTACK_RUN'
  | 'COUNTER_ATTACK'
  | 'SKILL_MOVE'
  | 'ANKLE_BREAKER'
  | 'FIRST_TOUCH_TURBO'
  | 'SHOT'
  | 'LONG_SHOT'
  | 'CHIP_SHOT'
  | 'GREEN_TIMED'
  | 'FINESSE_GOAL'
  | 'HEADER_SLAM'
  | 'GOAL_HOME'
  | 'GOAL_AWAY'
  | 'HAT_TRICK'
  | 'COMEBACK'
  | 'BIG_SAVE'
  | 'SUPER_SAVE'
  | 'POST_HIT'
  | 'WOODWORK_TWICE'
  | 'ACROBATIC'
  | 'BICYCLE_KICK'
  | 'VOLLEY_ROCKET'
  | 'DIVING_HEADER'
  | 'FAKE_SHOT'
  | 'BACKHEEL_PASS'
  | 'DRIVEN_CROSS'
  | 'TRIVELA'
  | 'BLITZ_CURLER'
  | 'STANDING_TACKLE'
  | 'DOUBLE_TOUCH'
  | 'ROULETTE'
  | 'ELASTICO'
  | 'OFFSIDE_TRAP'
  | 'POWER_SHOT'
  | 'THUNDER_FREE_KICK'
  | 'TEAM_FIRE'
  | 'CLUTCH_MINUTE'
  | 'INTERCEPTION'
  | 'SLIDE_MASTER'
  | 'OFFSIDE'
  | 'THROW_IN'
  | 'FOUL'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'SUBSTITUTION'
  | 'TACTICAL_CHANGE'
  | 'FREE_KICK'
  | 'ONE_ON_ONE'
  | 'MISSED_CHANCE'
  | 'DANGEROUS_ATTACK'
  | 'PENALTY'
  | 'CORNER'
  | 'AI_DANGER'
  | 'HALFTIME'
  | 'FULLTIME'
  | 'FPV_MODE';

/** Energetic male Arabic broadcast commentary — 60+ rich varied lines */
const AR_LINES: Record<CommentaryEvent, string[]> = {
  KICKOFF: [
    'يا سلام يا سلام! صافرة البداية تنطلق والأجواء نارية الليلة!',
    'بسم الله على بركة الله، قمة كروية مشتعلة تبدأ الآن!',
    'المدرجات تهتز يا رجل! ليلة أركيدية من نار تنطلق صافرتها!',
  ],
  PASS: [
    'تمريرة سريعة ومتقنة، الكرة تمشي كالسحر!',
    'يا عيني على اللمسة الواحدة والسرعة في التحضير!',
    'نقلة ذكية تفتح المساحات في وسط الميدان!',
    'يا سلااام على سلاسة التمرير، كأن الكرة تعرف الطريق!',
    'بالملّيمتر! تمريرة تُدرَّس في معاهد كرة القدم!',
  ],
  LONG_PASS: [
    'كرة طويلة عابرة للقارات خلف خط الدفاع!!',
    'يا الله على الرؤية! باص طويل ولا أروع نحو المساحة!',
    'إرسال طويل دقيق، والانطلاقة مستمرة على الطرف!',
    'كورة بالمقاس من ستين متر!! عين صقر فوق العشب!!',
  ],
  TIKI_TAKA: [
    'يا سلااام على التيكي تاكا!! سلسلة تمريرات تدوّخ الخصم!!',
    'سمفونية كروية خالصة!! الكرة لا تلمس الأرض من سرعتها!!',
    'خمس لمسات متتالية ولا أحد يلمس الكرة غيرهم!!',
    'يا له من عزف جماعي!! موزارت وبيتهوفن في وسط الميدان!!',
  ],
  ATTACK_RUN: [
    'انطلاقة صاروخية!! المساحات مفتوحة والهجمة تتصاعد!',
    'يا ساتر على السرعة! يضرب خط الدفاع من العمق!',
    'الله الله الله! يطير على الرواق كالريح العاتية!!',
  ],
  COUNTER_ATTACK: [
    'مرتدة خاطفة بسرعة البرق!! الدفاع في خبر كان!!',
    'انفجار هجومي من لا شيء!! هجمة مرتدة تدرس!!',
    'يا لطيف يا لطيف! عاصفة مرتدة لا ترحم ولا تنتظر!!',
  ],
  SKILL_MOVE: [
    'أوووه! مهارة خيالية يمر بها من المدافع بكل أناقة!',
    'يا فنان يا فنان! مراوغة تدرس في أكاديميات كرة القدم!',
    'يا سلام على الرشاقة والخدعة السريعة!',
    'يا عيني يا عيني! الكرة تغني تحت قدميه!!',
    'موسيقى يا ولدي! يرقص بالكرة وسط الغابة الدفاعية!!',
  ],
  ANKLE_BREAKER: [
    'يا ساتر يا رجل!! كسر كاحل المدافع وأرسله خارج اللقطة!!',
    'لاااا حرام عليك!! مراوغة مهينة أسقطت الدفاع على العشب!!',
  ],
  FIRST_TOUCH_TURBO: [
    'استلام خرافي ودفعة سرعة نارية باللمسة الأولى!!',
  ],
  SHOT: [
    'يسدد!! الكرة تتجه نحو المرمى!',
    'فرصة خطيرة وتصويبة سريعة في منطقة الجزاء!',
    'يضرب بقوة!! هل تهز الشباك؟!',
  ],
  LONG_SHOT: [
    'من بعيييد يطلق قذيفة صاروخية!! يا مجنون!!',
    'جرب حظه من خارج المنطقة، تسديدة تزمجر في السماء!',
    'مدفعية بعيدة المدى! الكرة تنخفض بسرعة نحو الزاوية!',
  ],
  CHIP_SHOT: [
    'يا سلاااام على اللوب!! أسقطها فوق الحارس بكل برود!!',
    'لمسة فنان!! كرة ساقطة خبيثة تعبر من فوق القفازات!!',
  ],
  GREEN_TIMED: [
    'توقيت أخضر مثااالي!! ضربة ولا في الأحلام!!',
    'يا الله على الإتقان!! في اللحظة الذهبية أطلق الصاروخ!!',
  ],
  FINESSE_GOAL: [
    'آر تو خيالية!! قوس ساحر يلتف ويعانق المقص البعيد!!',
    'هدف منحني مرسوم بالفرجار!! مستحيل على أي حارس!!',
  ],
  HEADER_SLAM: [
    'رأسية مدفعية في الهواء!! يرتقي أعلى من الجميع!!',
  ],
  GOAL_HOME: [
    'جووووووول!! جوووووول!! الله الله يا كورة القدم!! هدف يزلزل الكون!!',
    'في الشبااااك!! يا ربااااه ما هذا الجمال وما هذه الروعة!!',
    'ولّعت الدنيا!! هدف عالمي يحفر في الذاكرة!!',
    'يا نهار أبيض!! المرمى ينفجر والجمهور في قمة الجنون!!',
    'لا لا لا لا! مستحيل! مستحيل! مستحيل! كرة في الشباك يا سيدي المعلّم!!',
    'عالمية يا ولدي! الشباك تبكي وتضحك في نفس اللحظة! الله الله الله!!',
    'يا تاريخ يا تاريخ! اكتبوا هذا الهدف بماء الذهب! الكرة تعانق المقص!!',
    'با با با با با! أي إبداع وأي جنون هذا؟! الملعب كلّه وقف على قدميه!!',
    'يا سيدي يا سيدي! هي ذي كرة القدم اللي نحبوها ونعشقوها! هدف أسطوري!!',
    'ضربة معلم! الشباك تهتز والليلة ليلة الفرح والانتصار الكبير!!',
  ],
  GOAL_AWAY: [
    'جوووول للخصم! يا ساتر على المرتدة القاتلة، الشباك تهتز!',
    'هدف مباغت للخصم! لا بد من الرد السريع الآن!',
    'آه يا حسرة! غلطة صغيرة كلفت الكثير! الكرة في الشباك!',
  ],
  HAT_TRICK: [
    'هاااتريك!! هاااتريك تاريخي!! ثلاثة أهداف والملعب يصفق واقفاً!!',
    'يا رجل هذا وحش غير طبيعي!! ثلاثية لا تُصدَّق!!',
    'ارفعوا القبعة! الهاتريك صار في الجيب والأسطورة تكتب التاريخ!!',
  ],
  COMEBACK: [
    'يا للعودة الخرافية!! لا يستسلمون أبداً، ريمونتادا نارية!!',
    'لا مستحيل في كرة القدم! قلبوا الطاولة وسط دهشة العالم!!',
  ],
  BIG_SAVE: [
    'يا الله يا الله!! تصدّي خيالي من الحارس! طار لها مثل الصقر!!',
    'قفاز من ذهب!! أنقذ فريقه من هدف محقق مئة بالمئة!',
    'تمركز عالمي من الحارس! أبعد الصاروخ بكل ثبات وبراعة!!',
    'لا لا لا! حارس من كوكب آخر! قال لها: مش عندي النهاردة!!',
    'الله عليك يا عملاق! أخرجها من فم الأسد وأبقى الفريق في المباراة!!',
  ],
  SUPER_SAVE: [
    'مستحيل!! مستحيل!! تصدّي القرن يخرجها بأطراف الأصابع!!',
    'يا ربااااه! تصدّي يساوي هدفين! القفاز الذهبي في أبهى صورة!!',
  ],
  POST_HIT: [
    'لااااا في القائم!! العارضة تمنعنا من هدف تاريخي!!',
    'يا حرااام! صوت القائم يرن في أرجاء الملعب!',
    'الخشب يتحدث اليوم! سانتيمترات فقط فصلتنا عن الجنون الكروي!!',
  ],
  WOODWORK_TWICE: [
    'مش معقووول!! الحظ يعاند بشدة، القائم يرفض الكرة مرة أخرى!!',
  ],
  ACROBATIC: [
    'يا مجنون يا فنان!! مقصية بهلوانية خيالية في الهواء!!',
    'إنهاء أكروباتي مذهل لا يفعله إلا الأساطير!',
  ],
  RED_CARD: [
    'بطاقة حمراء مباشرة!! طرد قاسٍ يغيّر مجريات المباراة بالكامل!!',
    'لا رحمة من الحكم! كارت أحمر وخروج من الملعب فوراً!',
  ],
  SUBSTITUTION: [
    'تبديل تكتيكي من المدرب لتنشيط الخطوط وضخ دماء جديدة!',
    'تغيير جديد على أرضية الميدان بحثاً عن الحسم!',
  ],
  TACTICAL_CHANGE: [
    'المدرب يغيّر الخطة التكتيكية الآن! هل نشهد ردة فعل فورية؟',
    'تعديل تكتيكي واضح في التمركز وأسلوب اللعب!',
  ],
  FREE_KICK: [
    'ركلة حرة خطيرة في موقع مثالي للتسديد المقوّس!',
    'الحائط البشري يصطف والأنفاس محبوسة قبل تنفيذ الركلة الحرة!',
  ],
  ONE_ON_ONE: [
    'انفراد صريح وجهاً لوجه مع الحارس!! فرصة ذهبية لا تضيع!!',
    'يا ساتر!! واحداً على واحد أمام المرمى!!',
  ],
  MISSED_CHANCE: [
    'يا حراااام!! فرصة لا تصدّق ضاعت بغرابة شديدة!',
    'أهدر هدفاً محققاً! الجمهور يمسك برأسه في المدرجات!',
  ],
  DANGEROUS_ATTACK: [
    'هجمة خطيرة جداً تتصاعد الآن داخل مناطق الخصم!',
    'تحرك هجومي منظم والمساحات تنفتح أمام المهاجمين!',
  ],
  BICYCLE_KICK: [
    'يا ربااااه!! مقصية خلفية من عالم آخر!! هدف الموسم!!',
    'انقلب في الهواء وأطلقها مقصية نارية!! يا جنون كرة القدم!!',
    'خيالية!! مقصية على طريقة الأساطير تهز أرجاء الملعب!!',
  ],
  VOLLEY_ROCKET: [
    'على الطااائر!! صاروخ لا يصدق قبل أن تلمس الكرة الأرض!!',
    'تسديدة طائرة متقنة كالرصاصة نحو المرمى!!',
  ],
  DIVING_HEADER: [
    'رأسية طائرة انتحارية!! ارتماءة بطولية في منطقة الست ياردات!!',
    'يطير في الهواء ويضربها برأسه كالقذيفة!!',
  ],
  FAKE_SHOT: [
    'يا سلااام على التمويه!! أرسل المدافع إلى المدرجات!!',
    'خدعة تسديد عبقرية تفتح له المرمى بالكامل!!',
  ],
  BACKHEEL_PASS: [
    'يا فنان بالكعب!! لمسة سحرية لا يراها إلا الكبار!!',
    'تمريرة بالكعب ولا أروع تخدع خط الدفاع بأكمله!!',
  ],
  DRIVEN_CROSS: [
    'عرضية أرضية سريعة ومميتة أمام خط المرمى!!',
  ],
  TRIVELA: [
    'تريفيلا بوجه القدم الخارجي!! قوس جنوني يحير الحارس!!',
  ],
  BLITZ_CURLER: [
    'بلتز كير أسطورية!! قوس ذهبي يلف في السماء ثم يهبط فجأة في المقص!!',
    'يا ربااااه!! بلتز كير لا تُصد ولا تُرد!! هبوط قاتل في اللحظة الأخيرة!!',
    'تسديدة بلتز كير على طريقة الكبار!! الكرة تلتف وتغوص كالنسر!!',
  ],
  STANDING_TACKLE: [
    'تدخل واقف مثالي يقطع الكرة بأناقة!!',
    'افتكاك نظيف وحاسم بدون خطأ!!',
  ],
  DOUBLE_TOUCH: [
    'دبل تاتش خرافي يفتح الزاوية في لمح البصر!!',
    'يا سلام على الدبل تاتش السريع!!',
  ],
  ROULETTE: [
    'روليت مارسيليا بدوران كامل 360 درجة!! فنان يا رجل!!',
    'يا الله على الروليت الساحرة وسط المدافعين!!',
  ],
  ELASTICO: [
    'إيلاستيكو كهربائي يكسر ظهر المدافع!!',
    'خدعة إيلاستيكو عالمية تذهل المدرجات!!',
  ],
  OFFSIDE_TRAP: [
    'تقدم جماعي ذكي من الدفاع لتطبيق مصيدة التسلل!!',
  ],
  POWER_SHOT: [
    'صاروخ أرض جو!! يا على القوة، الشباك كادت تتمزق!',
    'قذيفة مدوية بسرعة البرق نحو المرمى!!',
  ],
  THUNDER_FREE_KICK: [
    'ركلة حرة صاروخية تعبر فوق الحائط وتشتعل!!',
  ],
  TEAM_FIRE: [
    'الفريق اشتعل نااار!! وضع الاندفاع الكامل مفعّل الآن!!',
    'طاقة خرافية في الملعب!! كل لاعب يركض بروح الأسد!!',
  ],
  CLUTCH_MINUTE: [
    'الدقائق القاتلة يا رجل!! كل كرة الآن تساوي ذهباً!!',
  ],
  INTERCEPTION: [
    'قراءة عبقرية للمسار! يقطع الكرة ويشعل الهجمة!',
  ],
  SLIDE_MASTER: [
    'تدخل نظيف كالسكين! ينتزع الكرة من قدم المهاجم ببراعة!',
  ],
  OFFSIDE: [
    'الراية مرفوعة! تسلل واضح على المهاجم!',
    'توقيت الانطلاقة سبق الكرة، الحكم يحتسب تسلل.',
  ],
  THROW_IN: [
    'الكرة تغادر الخط الجانبي، رمية تماس الآن.',
    'تخرج خارج الميدان، رمية تماس لتجديد البناء الهجومي.',
  ],
  FOUL: [
    'صافرة الحكم! خطأ وتدخل قوي لإيقاف الهجمة!',
    'مخالفة واضحة، وركلة حرة خطيرة في الطريق.',
  ],
  YELLOW_CARD: [
    'البطاقة الصفراء تخرج من جيب الحكم بعد تدخل متهور!',
  ],
  PENALTY: [
    'ركلة جزاء!! ركلة جزاء!! أعصاب من حديد في لحظة الحسم!',
  ],
  CORNER: [
    'ضربة ركنية خطيرة لك!! وجّهها جيداً داخل منطقة الست ياردات!',
    'ركنية عالية في طريقها إلى المرمى، الكل يصعد للرأسية الآن!',
    'فرصة ذهبية من الضربة الركنية!! نفذها بدقة نحو القائم البعيد!',
  ],
  AI_DANGER: [
    'انتبه! الخصم يضغط بقوة ويقترب من منطقة الجزاء!',
    'هجمة خطيرة للخصم، التغطية الدفاعية مطلوبة الآن!',
  ],
  HALFTIME: [
    'صافرة نهاية الشوط الأول! شوط ناري وننتظر عودة الإثارة في الثاني!',
  ],
  FULLTIME: [
    'صافرة النهاية!! يا لها من ملحمة كروية لا تُنسى أبداً!!',
    'انتهت القمة والمدرجات ما زالت تهتف بأعلى صوت!!',
  ],
  FPV_MODE: [
    'الآن داخل الملعب!! منظور الشخص الأول 5 ضد 5 يشتعل الآن!!',
  ],
};

const EN_LINES: Record<CommentaryEvent, string[]> = {
  KICKOFF: [
    'And we are underway under the stadium floodlights!',
    'Kickoff! High-octane arcade football is live right now!',
  ],
  PASS: ['Crisp one-touch passing moves it sharply!', 'Silky smooth build-up play!'],
  LONG_PASS: ['Sublime long ball launched right behind the defense!'],
  TIKI_TAKA: ['Pure tiki-taka magic! What a passing combination!'],
  ATTACK_RUN: ['Electric sprint into open space!'],
  COUNTER_ATTACK: ['Lightning counter-attack! The back line is wide open!'],
  SKILL_MOVE: ['OUTRAGEOUS skill move leaves the defender standing!'],
  ANKLE_BREAKER: ['OH STOP IT! Absolute ankle-breaker right on the turf!'],
  FIRST_TOUCH_TURBO: ['Velvet first touch and instant turbo burst!'],
  SHOT: ['Drives it hard toward goal!'],
  LONG_SHOT: ['From WAY downtown — a blistering long-range rocket!'],
  CHIP_SHOT: ['WHAT A CHIP! Floated cheekily right over the keeper!'],
  GREEN_TIMED: ['GREEN TIMED! Absolute perfection off the boot!'],
  FINESSE_GOAL: ['CURLED INTO THE TOP CORNER! Pure art!'],
  HEADER_SLAM: ['THUNDERING header! Dominated the air!'],
  GOAL_HOME: [
    'WHAT A GOAL!! Unstoppable strike into the back of the net!',
    'BOOOOM!! Absolute screamer shakes the stadium!',
    'GET IN!! World-class finish right there!',
  ],
  GOAL_AWAY: ['Goal for the visitors — clinical counter-punch!'],
  HAT_TRICK: ['HAT-TRICK HERO!! Take a bow, take the match ball home!'],
  COMEBACK: ['What a sensational comeback surge! They never quit!'],
  BIG_SAVE: ['INCREDIBLE SAVE by the goalkeeper! Reflexes of steel!'],
  SUPER_SAVE: ['SAVE OF THE SEASON! Fingertip brilliance!'],
  POST_HIT: ['OFF THE WOODWORK!! So close to a stunner!'],
  WOODWORK_TWICE: ['The post denies them AGAIN! Unbelievable luck!'],
  ACROBATIC: ['OH MY WORD! Acrobatic bicycle kick!'],
  RED_CARD: [
    'RED CARD! Straight dismissal — that changes the entire match!',
    'Sent off! The referee reaches straight for the red card!',
  ],
  SUBSTITUTION: ['Tactical substitution — fresh legs enter the pitch!'],
  TACTICAL_CHANGE: ['The manager adjusts the tactics — let us see how the shape responds!'],
  FREE_KICK: [
    'Dangerous free kick right in prime curling range!',
    'The wall lines up as anticipation builds around the box!',
  ],
  ONE_ON_ONE: [
    'Clean through one-on-one with the keeper! Golden chance!',
    'Face to face with the goalkeeper — massive moment!',
  ],
  MISSED_CHANCE: [
    'Oh, what a miss! Incredible chance goes begging!',
    'Wide of the target — the crowd cannot believe it!',
  ],
  DANGEROUS_ATTACK: ['Dangerous build-up opening space inside the final third!'],
  BICYCLE_KICK: [
    'OH MY GOD!! SENSATIONAL BICYCLE KICK!!',
    'OVERHEAD SCISSOR KICK!! STRAIGHT INTO THE HIGHLIGHT REEL!!',
  ],
  VOLLEY_ROCKET: ['CAUGHT IT SWEETLY ON THE VOLLEY! What a strike!'],
  DIVING_HEADER: ['SPECTACULAR diving header straight through the air!'],
  FAKE_SHOT: ['FILTHY fake shot sends the defender flying!'],
  BACKHEEL_PASS: ['Cheeky backheel flick unlocks the defense!'],
  DRIVEN_CROSS: ['Whipped low driven cutback right across the face of goal!'],
  TRIVELA: ['OUTRAGEOUS outside-boot trivela curl!'],
  BLITZ_CURLER: [
    'BLITZ CURLER!! Unbelievable whip and vicious late dip into the top corner!!',
    'OH MY WORD!! A signature Blitz Curler drops out of the sky!!',
  ],
  STANDING_TACKLE: ['Superb standing tackle wins possession cleanly!'],
  DOUBLE_TOUCH: ['Silky Double Touch glides straight past the marker!'],
  ROULETTE: ['Classic 360-degree Marseille Roulette! Pure elegance!'],
  ELASTICO: ['Electric Elastico whip leaves the defender frozen!'],
  OFFSIDE_TRAP: ['Defensive line steps up together — offside trap sprung!'],
  POWER_SHOT: ['THUNDERBOLT!! Pure venom on that strike!'],
  THUNDER_FREE_KICK: ['Whipped straight over the wall with lethal pace!'],
  TEAM_FIRE: ['TEAM FIRE ACTIVATED! Full adrenaline surge on the pitch!'],
  CLUTCH_MINUTE: ['Crunch time! Every single touch matters now!'],
  INTERCEPTION: ['Brilliant read to jump the passing lane!'],
  SLIDE_MASTER: ['Timed to perfection — clean winning tackle!'],
  OFFSIDE: ['Flag is up! Called back for offside!'],
  THROW_IN: ['Out over the touchline — throw-in coming up.'],
  FOUL: ['Whistle blows for a foul after a heavy challenge.'],
  YELLOW_CARD: ['Yellow card shown — reckless tackle!'],
  PENALTY: ['PENALTY KICK! Huge moment right in front of goal!'],
  CORNER: ['Corner kick awarded — attackers pack the six-yard box!'],
  AI_DANGER: ['Danger! The opposition pushes hard into the final third!'],
  HALFTIME: ['Half-time whistle! Catch your breath for the second half.'],
  FULLTIME: [
    'Full-time whistle! What an unforgettable match!',
    'That is full time — the crowd is still on its feet chanting!',
  ],
  FPV_MODE: [
    'Down on the grass! First-Person camera is live!',
  ],
};

const HIGH_PRIORITY_EVENTS = new Set<CommentaryEvent>([
  'GOAL_HOME',
  'GOAL_AWAY',
  'FINESSE_GOAL',
  'HAT_TRICK',
  'COMEBACK',
  'PENALTY',
  'RED_CARD',
  'ONE_ON_ONE',
  'POST_HIT',
  'WOODWORK_TWICE',
  'BIG_SAVE',
  'SUPER_SAVE',
  'ACROBATIC',
  'BLITZ_CURLER',
  'GREEN_TIMED',
  'TEAM_FIRE',
  'FULLTIME',
  'HALFTIME',
  'FPV_MODE',
]);

// Known male voice identifiers & female voice exclusions across Windows/macOS/Android/iOS/Chrome
const MALE_VOICE_TOKENS = [
  'maged',
  'majed',
  'tarik',
  'tariq',
  'hamza',
  'naayf',
  'omar',
  'khaled',
  'hassan',
  'karim',
  'salim',
  'shakir',
  'male',
  'man',
  'guy',
  'daniel',
  'george',
  'arthur',
  'james',
  'david',
  'mark',
  'ryan',
  'andrew',
  'thomas',
  'oliver',
  'brian',
  'alex',
  'fred',
  'gordon',
  'lee',
  'paul',
  'stefan',
  'alfie',
  'arjun',
];

const FEMALE_VOICE_TOKENS = [
  'female',
  'woman',
  'zira',
  'samantha',
  'laila',
  'leila',
  'salma',
  'hoda',
  'maryam',
  'mariam',
  'fatima',
  'sara',
  'noor',
  'zeina',
  'amal',
  'hazel',
  'susan',
  'libby',
  'sonia',
  'kate',
  'serena',
  'moira',
  'victoria',
  'karen',
  'tessa',
  'anna',
  'jenny',
  'aria',
];

function scoreMaleVoice(voice: SpeechSynthesisVoice, lang: 'ar' | 'en'): number {
  const name = voice.name.toLowerCase();
  const vLang = voice.lang.toLowerCase();
  let score = 0;

  if (lang === 'ar') {
    if (vLang === 'ar-sa') score += 45;
    else if (vLang === 'ar-eg' || vLang === 'ar-ae' || vLang === 'ar-kw' || vLang === 'ar-qa') score += 38;
    else if (vLang.startsWith('ar')) score += 30;
    else return -999;
  } else {
    if (vLang === 'en-gb') score += 42;
    else if (vLang === 'en-us') score += 36;
    else if (vLang.startsWith('en')) score += 28;
    else return -999;
  }

  if (MALE_VOICE_TOKENS.some((tok) => name.includes(tok))) score += 60;
  if (FEMALE_VOICE_TOKENS.some((tok) => name.includes(tok))) score -= 90;
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 12;
  if (voice.localService) score += 4;
  return score;
}

export interface CommentaryMatchContext {
  homeScore: number;
  awayScore: number;
  matchMinute: number;
  possessionTeam?: 'home' | 'away' | null;
  attackDanger?: number; // 0..1
}

export class ArabicCommentator {
  private enabled = true;
  private language: 'ar' | 'en' = 'ar';
  private lastSpokenAt = 0;
  private currentText = '';
  private cachedVoice: SpeechSynthesisVoice | null = null;
  private usingMaleMatchedVoice = false;
  private recentIndexByEvent = new Map<CommentaryEvent, number[]>();
  private lastEventTime = new Map<CommentaryEvent, number>();
  private matchContext: CommentaryMatchContext = { homeScore: 0, awayScore: 0, matchMinute: 0 };

  public setMatchContext(ctx: CommentaryMatchContext): void {
    this.matchContext = ctx;
  }

  public getMatchContext(): CommentaryMatchContext {
    return this.matchContext;
  }

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.pickVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.cachedVoice = null;
        this.pickVoice();
      });
    }
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -999;
    for (const v of voices) {
      const s = scoreMaleVoice(v, this.language);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }

    this.cachedVoice = best;
    this.usingMaleMatchedVoice =
      best !== null && MALE_VOICE_TOKENS.some((tok) => best!.name.toLowerCase().includes(tok));
    return this.cachedVoice;
  }

  public configure(enabled: boolean, language: 'ar' | 'en'): void {
    const langChanged = this.language !== language;
    this.enabled = enabled;
    this.language = language;
    if (langChanged) {
      this.cachedVoice = null;
      this.pickVoice();
    }
  }

  public unlock(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume();
        this.pickVoice();
      } catch {
        // ignore
      }
    }
  }

  public getText(): string {
    return this.currentText;
  }

  public say(event: CommentaryEvent, extraName?: string): string {
    const bank = this.language === 'ar' ? AR_LINES[event] : EN_LINES[event];
    // Anti-repetition ring buffer: avoid picking the same line consecutively when alternatives exist
    const recent = this.recentIndexByEvent.get(event) ?? [];
    const available = bank.map((_, i) => i).filter((i) => !recent.includes(i));
    const pool = available.length > 0 ? available : bank.map((_, i) => i);
    const chosenIdx = pool[Math.floor(Math.random() * pool.length)];
    const updatedRecent = [...recent, chosenIdx].slice(-Math.max(1, Math.min(2, bank.length - 1)));
    this.recentIndexByEvent.set(event, updatedRecent);

    const base = bank[chosenIdx] ?? bank[0];
    const scoreSuffix =
      event === 'GOAL_HOME' || event === 'GOAL_AWAY'
        ? ` (${this.matchContext.homeScore}-${this.matchContext.awayScore})`
        : '';
    const line = extraName ? `${base} — ${extraName}${scoreSuffix}` : `${base}${scoreSuffix}`;

    const tuning = getActivePatchTuning();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const isPriority = HIGH_PRIORITY_EVENTS.has(event);
    const minGap = isPriority ? 120 : Math.max(1050, tuning.minGapMs);
    const prevEventAt = this.lastEventTime.get(event) ?? 0;
    const perEventCooldown = isPriority ? 900 : 3800;

    if (!isPriority && (now - this.lastSpokenAt < minGap || now - prevEventAt < perEventCooldown)) {
      return this.currentText;
    }

    this.lastEventTime.set(event, now);
    this.currentText = line;
    if (!this.enabled) return line;
    this.lastSpokenAt = now;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.resume();
        if (isPriority) {
          window.speechSynthesis.cancel();
        } else if (window.speechSynthesis.speaking) {
          return line;
        }
        const utter = new SpeechSynthesisUtterance(line);
        utter.lang = this.language === 'ar' ? 'ar-SA' : 'en-GB';
        utter.volume = 1.0;

        // Energetic deep male sports-broadcaster tone
        const basePitch = this.usingMaleMatchedVoice ? 0.88 : 0.72;
        const isGoalEvent =
          event.startsWith('GOAL') || event === 'FINESSE_GOAL' || event === 'HAT_TRICK' || event === 'COMEBACK';
        const isHypeEvent =
          event === 'LONG_SHOT' ||
          event === 'ACROBATIC' ||
          event === 'BIG_SAVE' ||
          event === 'SUPER_SAVE' ||
          event === 'GREEN_TIMED' ||
          event === 'TEAM_FIRE' ||
          event === 'POWER_SHOT' ||
          event === 'CHIP_SHOT';

        utter.rate = this.language === 'ar'
          ? isGoalEvent
            ? 1.18
            : isHypeEvent
            ? 1.14
            : Math.min(1.16, Math.max(1.02, tuning.speechRate + 0.04))
          : isGoalEvent
          ? 1.15
          : 1.08;
        utter.pitch = isGoalEvent
          ? basePitch + 0.16
          : isHypeEvent
          ? basePitch + 0.09
          : basePitch;

        const voice = this.cachedVoice ?? this.pickVoice();
        if (voice) utter.voice = voice;
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback smoothly to broadcast subtitle
      }
    }
    return line;
  }

  public previewVoice(): string {
    this.lastSpokenAt = 0;
    const prev = this.enabled;
    this.enabled = true;
    const text = this.say('GOAL_HOME');
    this.enabled = prev;
    return text;
  }

  public clear(): void {
    this.currentText = '';
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }
}
