import type { StretchVisualId } from './stretchScenes.ts';

/**
 * What the player shows for each step, looked up by the step's name. The routines in a user's
 * database stay as they are, so drawings reach existing installs without a migration.
 */
export interface StretchGuide {
  visualId: StretchVisualId;
  /** One or two short sentences without gym terms. */
  howToSimpleAr: string;
  /** English name of the move, for a video search. */
  englishSearchQuery: string;
  /** Picture bundled with the app, shown instead of the drawing. Unused by the built-in steps. */
  mediaUrl?: string;
}

const guide = (visualId: StretchVisualId, englishSearchQuery: string, howToSimpleAr: string): StretchGuide => ({
  visualId, englishSearchQuery, howToSimpleAr,
});

const BY_NAME: Readonly<Record<string, StretchGuide>> = {
  'كارديو خفيف': guide('cardio_walk', 'brisk walking warm up',
    'امشي بسرعة ومرجح دراعاتك مع كل خطوة. جسمك يدفى ولسه قادر تتكلم عادي.'),
  'Cat-Cow': guide('cat_cow', 'cat cow stretch',
    'على إيديك وركبك: ارفع ضهرك لفوق زي القطة وبص لبطنك. بعدها نزّل بطنك بالراحة وبص قدامك.'),
  'Open Book': guide('open_book', 'open book thoracic rotation',
    'نام على جنبك وإيديك فوق بعض قدامك. افتح الإيد اللي فوق زي صفحة كتاب لحد ناحية ضهرك، وركبك مكانها.'),
  'Band Pull-Apart': guide('band_pull_apart', 'band pull apart',
    'امسك الأستك قدام صدرك ودراعاتك مفرودة. افتحهم على الجنبين لحد ما الأستك يقرب من صدرك، وارجع بالراحة.'),
  'Scapular Push-up': guide('scap_push_up', 'scapular push up',
    'اقف في وضع الضغط ودراعك مفرود طول الوقت. سيب صدرك ينزل سنة بين كتافك، وبعدين زق الأرض وارفع ضهرك.'),
  'دواير الدراع': guide('arm_circles', 'arm circles warm up',
    'افرد دراعك ولفّه دايرة كاملة: قدام، فوق، ورا، تحت. ابدأ صغيرة وكبّرها.'),
  'دواير الرسغ': guide('wrist_circles', 'wrist circles warm up',
    'اقفل إيدك من غير عصر، ولف كفك في دايرة ودراعك ثابت. بعدها اعكس الاتجاه.'),
  'Glute Bridge': guide('glute_bridge', 'bodyweight glute bridge',
    'نام على ضهرك وركبك متنية. زق الأرض بكعبك وارفع وسطك، واعصر المؤخرة ثانية فوق.'),
  'مرجحة الرجل قدام وورا': guide('leg_swing', 'front to back leg swings',
    'امسك في حاجة ثابتة وسيب رجلك تتمرجح لقدام ولورا زي البندول. جسمك من فوق مايتهزش.'),
  "World's Greatest Stretch": guide('worlds_greatest', "world's greatest stretch",
    'خد خطوة طويلة لقدام وحط إيديك على الأرض. ارفع الإيد اللي ناحية الرجل القدامية للسقف وبص عليها.'),
  'الركبة فوق المشط للـ Ankle': guide('ankle_wall', 'knee to wall ankle mobility drill',
    'اقف قدام الحيطة ورجل قدام. قرّب ركبتك من الحيطة وارجع، وكعبك مايترفعش من الأرض.'),
  'سكوات بوزن الجسم': guide('bodyweight_squat', 'bodyweight squat',
    'مد إيديك قدامك وانزل كأنك هتقعد على كرسي، واطلع. كعبك على الأرض وركبك رايحة ناحية صوابعك.'),
  'External Rotation بالأستك': guide('band_external_rotation', 'band external rotation shoulder',
    'لزّق كوعك في جنبك وإيدك قدام بطنك. لف إيدك لبرّه زي باب بيتفتح، وكوعك مايبعدش عن جنبك.'),
  'Scapular Pull-up': guide('scap_pull_up', 'scapular pull up',
    'اتعلق في البار ودراعك مفرود. نزّل كتافك لتحت فجسمك يترفع سنة صغيرة، من غير ما تتني كوعك.'),
  'فتح وقفل الصوابع': guide('finger_pumps', 'finger flexion extension forearm warm up',
    'اقفل إيدك، وبعدين افتح صوابعك على الآخر. كرر بسرعة لحد ما ساعدك يدفى.'),
  Inchworm: guide('inchworm', 'inchworm exercise',
    'انزل بإيديك على الأرض وامشي بيهم لقدام لحد ما جسمك يبقى خط مستقيم. بعدها امشي بيهم لورا واقف.'),
  'Dead Bug': guide('dead_bug', 'dead bug exercise',
    'نام على ضهرك وارفع إيديك ورجليك. نزّل دراع والرجل العكسية سوا بالراحة، وضهرك لازق في الأرض.'),
  'شد الـ Hip Flexor على ركبة': guide('hip_flexor_kneel', 'half kneeling hip flexor stretch',
    'الركبة اللي ورا على الأرض. زق حوضك لقدام بالراحة لحد ما تحس بشد في مقدمة الفخد، من غير ما تقوّس ضهرك.'),
  'شد الخلفية والرجل مرفوعة': guide('hamstring_bench', 'standing hamstring stretch foot on bench',
    'حط كعبك على حاجة واطية وميل بصدرك لقدام وضهرك مفرود. وقف أول ما تحس بشد ورا الفخد.'),
  'شد الـ Glute رقم 4': guide('figure_four', 'supine figure four glute stretch',
    'نام على ضهرك وحط كعبك على الركبة التانية، شكل رقم 4. اسحب الفخد اللي تحت ناحية صدرك.'),
  'شد الصدر على الباب': guide('chest_doorway', 'single arm doorway chest stretch',
    'سنّد ساعدك على حرف الباب ولف صدرك للناحية التانية بالراحة. هتحس بالشد في صدرك من قدام.'),
  'شد الترايسبس فوق الراس': guide('triceps_overhead', 'overhead triceps stretch',
    'ارفع كوعك لفوق وسيب إيدك تنزل ورا راسك. بالإيد التانية زق الكوع ناحية راسك بالراحة.'),
  'شد اللاتس على عمود': guide('lat_post', 'standing lat stretch holding pole',
    'امسك عمود بإيدك وارجع بمؤخرتك لورا كأنك بتشده. هتحس بشد من تحت باطك لحد جنبك.'),
  "Child's Pose": guide('child_pose', "child's pose stretch",
    'اقعد على كعبك وانزل بصدرك على فخادك، ومد إيديك لبعيد قدامك. سيب جسمك يتقل مع كل نفس.'),
  'شد الكتف الخلفي': guide('cross_body', 'cross body shoulder stretch',
    'مد دراعك قدام صدرك للناحية التانية، وقرّبه عليك بالإيد التانية. ماترفعش كتفك.'),
  'شد السمانة على الحيطة': guide('calf_wall', 'standing calf stretch against wall',
    'إيديك على الحيطة ورجل ورا مفرودة. ميل لقدام وكعب الرجل اللي ورا لازق في الأرض.'),
  'شد البايسبس والساعد على الحيطة': guide('biceps_wall', 'wall biceps stretch',
    'حط كفك على حيطة جنبك ودراعك مفرود لورا سنة. لف صدرك بعيد عن الحيطة لحد شد خفيف.'),
  'شد الرقبة على الجنب': guide('neck_side', 'upper trap neck side stretch',
    'ميّل راسك على جنب كأنك بتقرّب ودنك من كتفك. الكتف التاني سايب ونازل لتحت.'),
  'الركبتين على الصدر': guide('knees_to_chest', 'double knee to chest stretch',
    'نام على ضهرك واحضن ركبك ناحية صدرك. سيب ضهرك يرخي على الأرض.'),
  'رجلك على الكرسي ونفس عميق': guide('legs_on_chair', '90 90 breathing legs on chair',
    'نام على ضهرك وحط رجليك على كرسي. خد نفس يعلّي بطنك، وطلّعه بالراحة خالص.'),
  'لف الحوض 90/90': guide('hip_90_90', '90 90 hip switches',
    'اقعد وسنّد بإيديك وراك ورجليك واسعة. نزّل ركبك الاتنين يمين، وبعدين لفهم شمال.'),
  'مرجحة الحوض في وضع الضفدع': guide('frog_rock', 'frog stretch rock back',
    'انزل على إيديك وركبك وافتح ركبك على الجنبين. ارجع بمؤخرتك لورا لحد شد جوه الفخد، وارجع لقدام.'),
  'قعدة السكوات العميقة': guide('deep_squat_hold', 'deep squat hold stretch',
    'امسك في عمود وانزل قاعد لتحت على قد ما ترتاح. زق ركبك لبرّه بكوعك، وكعبك على الأرض.'),
  'شد باطن الساعد': guide('forearm_inner', 'wrist flexor stretch',
    'افرد دراعك قدامك وصوابعك لفوق كأنك بتقول "قف". اسحب صوابعك ناحيتك بالإيد التانية.'),
  'شد ضهر الساعد': guide('forearm_outer', 'wrist extensor stretch',
    'افرد دراعك قدامك وسيب كفك ينزل لتحت. قرّبه ناحيتك بالإيد التانية بالراحة.'),
  'فتح الصوابع ضد أستك': guide('finger_band', 'finger extension rubber band exercise',
    'لف أستك رفيع حوالين صوابعك وهي مقفولة. افتحها ضد الأستك، وارجع ببطء.'),
};

const rowing = guide('cardio_row', 'rowing machine warm up technique',
  'زق برجلك الأول، وبعدين اسحب المقبض لبطنك. ارجع بالراحة، وخليك على الهادي.');

/** Steps that share a name but are done differently in one routine. */
const BY_ROUTINE: Readonly<Record<string, Readonly<Record<string, StretchGuide>>>> = {
  dynamic_leg: {
    'كارديو خفيف': guide('cardio_bike', 'stationary bike warm up',
      'بدّل على العجلة على الهادي لحد ما جسمك يدفى. المفروض تقدر تتكلم وانت شغال.'),
  },
  dynamic_pull: { 'كارديو خفيف': rowing },
  dynamic_upper: { 'كارديو خفيف': rowing },
  dynamic_full_body: {
    'كارديو خفيف': guide('cardio_rope', 'jump rope basic warm up',
      'نط نطات صغيرة على مشط رجلك ولف الحبل من إيدك. مفيش حبل؟ أي جهاز كارديو ينفع.'),
  },
  snack_squat_depth: {
    'الركبة فوق المشط للـ Ankle': guide('ankle_half_kneel', 'half kneeling ankle dorsiflexion mobility',
      'انزل على ركبة والرجل التانية قدامك. زق ركبتك القدامية لقدام وارجع، وكعبها لازق في الأرض.'),
  },
};

/** `undefined` for a step the app does not know, which then shows its own text only. */
export function guideFor(routineId: string, nameAr: string): StretchGuide | undefined {
  const own = (table: Readonly<Record<string, StretchGuide>> | undefined) =>
    table && Object.hasOwn(table, nameAr) ? table[nameAr] : undefined;
  return own(BY_ROUTINE[routineId]) ?? own(BY_NAME);
}

/** A search, not a fixed video, so the link cannot go dead. */
export const videoSearchUrl = (query: string): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} form tutorial`)}`;
