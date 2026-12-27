/* =========================================================
   SUNWAI, Complete Bilingual Dictionary (English / हिंदी)
   Every page, header, button, placeholder, badge, modal,
   and dynamic ledger label updates instantaneously on toggle.
   ========================================================= */

const SUNWAI_DICT = {
  en: {
    // Workspace bar & nav
    ws_citizen: "Citizen",
    ws_admin: "Municipal Head",
    ws_dispatch: "Dispatch",
    ws_field: "Field Crew",
    theme_dark: "Dark",
    theme_light: "Light",
    brand_sub: "Civic Grievance & Accountability",
    search_ph: "Ticket ID (SNW-4471)",
    btn_track: "Track",
    nav_home: "Home",
    nav_report: "Report",
    nav_track: "Public Ledger",
    nav_news: "Civic News",
    nav_login: "Staff Sign In",
    nav_cta: "File a Grievance",
    skip_content: "Skip to main content",
    sign_out: "Sign out",

    // Home, Editorial Hero
    hero_edition: "Public Service Ledger · Lucknow Wards",
    hero_title: "Report a civic issue once. Follow it until it is truly fixed.",
    hero_slogan: "Because you deserve an answer.",
    hero_lede: "Sunwai records potholes, broken streetlights, water leaks, and waste issues directly into the responsible ward queue, and closes a case only after citizens confirm the repair.",
    hero_cta_primary: "File a Grievance",
    hero_cta_secondary: "View Public Ledger",
    hero_stat_verified: "Verified closures",
    hero_stat_avg: "Avg resolution",
    hero_stat_overdue: "Past deadline",
    stat_days_unit: "days",
    ledger_live_kicker: "Live Public Record",
    ledger_head: "Latest Public Entries",
    ledger_all: "Open full ledger",
    ledger_empty_title: "No reports yet",
    ledger_empty_desc: "Submitted civic issues will appear here immediately.",
    ledger_awaiting_hint: "Awaiting your confirmation",
    ledger_click_verify: "Confirm repair",

    // Home, Interactive Brand Story / How Hearing Works
    story_kicker: "The Meaning of Sunwai",
    story_title: "सुनवाई: A hearing where every voice receives a reply",
    story_body: "Most civic apps fail because they only collect complaints. The Sunwai emblem pairs the citizen's voice on the left with the city's response on the right, closing the loop only when both sides meet.",
    story_pulse_btn: "Send a listening pulse",
    story_phrase_1: "You speak. The ward listens.",
    story_phrase_2: "Every stage stays on the public record.",
    story_phrase_3: "No ticket closes without citizen proof.",

    // Hero Animated Story Film
    film_tab_story: "Story Film",
    film_tab_emblem: "Live Emblem",
    film_play: "Play",
    film_pause: "Pause",
    film_replay: "Replay",
    film_scene_1: "A citizen walks down the street and spots a dangerous pothole.",
    film_scene_2: "They stop to write a long complaint report by hand on paper.",
    film_scene_3: "Handed to an officer, the paper flies off into an endless pile.",
    film_scene_4: "The municipal head, buried under stacks of reports, despairs at his desk.",
    film_scene_5: "He wakes up to find every report neatly sorted on the Sunwai mobile site.",
    film_scene_6: "Photo, location, ward routing, live updates, and citizen proof pop right out.",
    film_scene_7: "Now citizens report online in 30 seconds and track progress on Sunwai.",

    // Home, Process Rail
    flow_kicker: "How a Complaint Moves",
    flow_title: "Four transparent stages, zero black boxes",
    step_1_t: "Report",
    step_1_s: "Photo & location, no login",
    step_2_t: "Route",
    step_2_s: "Matched to the right ward",
    step_3_t: "Resolve",
    step_3_s: "Grouped crew dispatch",
    step_4_t: "Confirm",
    step_4_s: "Verified by citizens",
    step_1_h: "File directly from where you stand in under thirty seconds.",
    step_1_p: "Attach a photo, confirm your pin on the map, and receive a permanent tracking ID without creating an account.",
    step_1_cta: "File a Grievance",
    step_2_h: "Automatically routed to the ward and department responsible.",
    step_2_p: "Nearby reports for the same issue are surfaced immediately so residents can upvote instead of creating duplicates.",
    step_2_cta: "Browse Public Ledger",
    step_3_h: "Nearby tasks are dispatched together as a single efficient route.",
    step_3_p: "Every category carries a clear resolution deadline. Overdue work escalates visibly on the ward dashboard.",
    step_3_cta: "Follow Progress",
    step_4_h: "Departments never self-certify their own work as finished.",
    step_4_p: "Before-and-after proof opens for citizen sign-off. Incomplete repairs reopen immediately and raise the alert.",
    step_4_cta: "View Public Ledger",

    // Home, Principles
    why_kicker: "Why It Works",
    why_title: "Designed for citizens and municipal teams alike",
    p1_k: "Frictionless Entry",
    p1_t: "Anyone can report in Hindi or English",
    p1_d: "No passwords, no confusing department forms, and automatic location tagging ensure genuine issues reach the queue quickly.",
    p2_k: "Coordinated Action",
    p2_t: "Less wasted travel for repair crews",
    p2_d: "Clustering nearby complaints lets one crew solve multiple tickets in a single outing while staying on schedule.",
    p3_k: "Independent Closure",
    p3_t: "Trust backed by citizen verification",
    p3_d: "Ward scores count only citizen confirmed repairs, rewarding reliable departments and surfacing persistent bottlenecks.",

    // Home, Scoreboard
    score_kicker: "Accountability Index",
    score_title: "Civic Health Score by Ward",
    score_sub: "Compiled exclusively from citizen confirmed closures, never unverified department claims.",
    score_cta: "Full Ward Dashboard",
    legend_healthy: "Healthy (70+)",
    legend_mod: "Moderate (50 to 69)",
    legend_low: "Needs attention (<50)",

    // Footer
    footer_tagline: "Because you deserve an answer.",
    footer_team: "Team GIT BASH",
    footer_college: "Devansh Pandey & Lakshya Agnihotri · Maharana Pratap Engineering College (046)",
    footer_nav_head: "Platform",
    footer_note: "Smart Cities & Public Services civic accountability prototype.",

    // Status labels
    status_reported: "Reported",
    status_acknowledged: "Acknowledged",
    status_in_progress: "In Progress",
    status_resolved: "Awaiting Sign-Off",
    status_verified: "Verified & Closed",
    status_overdue: "Past Deadline",

    // Categories
    cat_pothole: "Pothole & Road",
    cat_streetlight: "Streetlight Outage",
    cat_garbage: "Waste & Sanitation",
    cat_water_leak: "Water & Drainage",
    cat_infra: "Footpath & Infrastructure",

    // Report Page
    report_kicker: "Citizen Filing Desk",
    report_title: "File a civic grievance",
    report_lede: "No account required. Share a photo, pin the spot on the map, and keep the ticket ID to follow every update.",
    lbl_photo: "1. Photograph of the issue",
    photo_drop_t: "Select or capture a photograph",
    photo_drop_s: "Automatically resized for fast mobile upload",
    photo_ready: "Photo attached",
    suggested_cat: "Suggested issue type:",
    ai_breakdown_title: "Suggested Category Breakdown",
    ai_breakdown_note: "Click any bar to change the category.",
    ai_breakdown_vision: "Click any bar to change the category.",
    letter_scan_btn: "Scan Handwritten Letter",
    letter_lang_auto: "Auto (HI + EN)",
    letter_reading: "Reading your letter…",
    letter_translating: "Translating to clear English…",
    letter_done: "Ready, review or edit below before submitting",
    letter_original_lbl: "Original detected text (editable)",
    letter_retranslate_btn: "Re-translate to English",
    letter_rescan_btn: "Scan Another",
    letter_empty_err: "Could not read clear text. Try flat lighting, no shadows, or edit manually.",
    letter_tip_local: "",
    letter_tip_vision: "",
    lr_title: "Letter Reader",
    lr_orig: "Original",
    lr_enh: "Enhanced",
    lr_ph: "Review or fix any misread words, then click Re-translate…",
    lr_engine_trocr: "Letter Reader",
    lr_engine_vision: "Letter Reader",
    lr_engine_neural: "Letter Reader",
    lr_engine_local: "Letter Reader",
    lr_clarity_suffix: "% clarity",
    lr_reading_vision: "Reading your letter…",
    lr_reading_neural: "Reading your letter…",
    lr_warn_title_local: "Please review the text",
    lr_warn_title_empty: "Could not read the letter clearly",
    lr_warn_desc: "Some handwriting was hard to read clearly, so we kept your description unchanged. Edit the text below and click Re-translate.",
    lr_review_prompt: "Review or edit the text below, then click Re-translate to English.",
    lr_low_toast: "Some words were unclear. Please review before continuing.",
    lr_tip_neural: "",
    lr_retranslate_fail: "Translation failed.",
    lr_scan_fail: "Could not scan letter.",
    lbl_desc: "2. Brief description",
    desc_ph: "Describe what happened and any nearby landmark…",
    lbl_location: "3. Exact location",
    btn_use_gps: "Use my location",
    lbl_pin: "Selected pin:",
    lbl_pin_hint: "Drag the marker to fine-tune the spot.",
    lbl_ward: "Municipal ward",
    lbl_category: "Issue category",
    dup_title: "Similar issue already reported nearby",
    dup_upvote_btn: "Upvote existing report",
    btn_submit_report: "Submit Grievance",
    submitting: "Submitting…",
    success_badge: "Filed",
    success_title: "Your grievance is on the public record",
    success_id_lbl: "Tracking ID:",
    success_track_btn: "Follow this report",
    success_another_btn: "File another issue",

    // Track Page
    track_kicker: "Open Public Record",
    track_title: "Civic Issue Ledger",
    track_lede: "Browse every submitted report, filter by ward or status, support nearby issues, or inspect locations on the map.",
    search_ledger_ph: "Search ticket ID or keyword…",
    opt_all_wards: "All wards",
    opt_all_issues: "All issue types",
    opt_all_statuses: "All statuses",
    view_list: "Ledger",
    view_map: "Map",
    btn_prev: "Previous",
    btn_next: "Next",
    lbl_target: "Target:",
    empty_ledger_t: "No matching records",
    empty_ledger_d: "Try clearing a filter or searching with another ticket ID.",
    btn_clear_filters: "Clear filters",
    btn_view_details: "Inspect",
    modal_before: "Before",
    modal_after: "After",
    modal_timeline: "Record History",
    modal_confirm_h: "Citizen Verification",
    modal_confirm_p: "The ward marked this resolved. Confirm to permanently close the record, or reopen if work remains incomplete.",
    btn_confirm_fix: "Confirm Repair",
    btn_reopen_issue: "Reopen Issue",

    // Admin Dashboard
    admin_kicker: "Municipal Oversight",
    admin_title: "Ward Accountability Dashboard",
    admin_sub: "Overview across all participating wards",
    admin_live: "Live updates",
    btn_export_pdf: "Export Report (PDF)",
    kpi_verified: "Verified closures",
    kpi_verified_s: "Citizen-confirmed",
    kpi_avg: "Avg resolution",
    kpi_avg_s: "Days to close",
    kpi_reopen: "Reopen rate",
    kpi_reopen_s: "Disputed fixes",
    kpi_overdue: "Past deadline",
    kpi_overdue_s: "Requires action",
    rank_title: "Ward Ranking",
    th_rank: "Rank",
    th_ward: "Ward",
    th_score: "Score",
    th_open: "Open",
    th_reopen: "Reopened",
    th_overdue: "Overdue",
    th_trend: "Trend",
    hotspots_title: "Emerging Hotspots",
    hotspots_sub: "Wards showing elevated complaint volume in recent days.",
    btn_assign_crew: "Assign crew",
    overdue_title: "Overdue Register",
    th_ticket: "Ticket",
    th_issue: "Issue",
    th_type: "Type",
    th_action: "Action",
    btn_open: "Open",
    no_overdue: "All open complaints are currently within their target deadlines.",
    sys_summary: "System status & backups",

    // Dispatch & Field Crew
    dispatch_kicker: "Operations Desk",
    dispatch_title: "Dispatch & Batch Routes",
    dispatch_sub: "Nearby complaints are grouped into single routes so field teams resolve more per trip.",
    dispatch_savings: "Approx. 62% less travel time",
    crews_title: "On-Duty Crews",
    queue_title: "Open Dispatch Queue",
    route_title: "Clustered Route Map",
    btn_send_route: "Send Route to Crew",
    field_brand: "Sunwai Field",
    btn_phone_frame: "Phone View",
    btn_start_work: "Start Work",
    btn_upload_proof: "Upload Proof Photo",
    awaiting_citizen: "Awaiting citizen confirmation",

    // Login
    login_kicker: "Authorized Personnel",
    login_title: "Staff sign in",
    login_sub: "Access your ward dashboard or assigned field crew queue.",
    lbl_username: "Username",
    lbl_password: "Password",
    ph_username: "Enter username",
    ph_password: "Enter password",
    btn_signin: "Sign in",
    signing_in: "Signing in…",

    // Civic News & Ward Bulletins
    news_kicker: "Ward Bulletins & Advisories",
    news_title: "Civic News",
    news_sub: "Official notices, maintenance advisories, and local civic updates for your ward.",
    news_all_link: "All bulletins",
    news_official_tag: "Official Notice",
    news_desk_tag: "Civic Desk",
    news_citywide: "All Wards · Citywide",
    news_sample_note: "Live local headlines from public news publishers alongside official ward notices.",
    news_source_link: "Read original article ↗",
    news_offline_note: "Live news feed is temporarily unreachable. Showing official notices published by ward officers.",
    news_cat_all: "All",
    news_cat_notice: "Notices",
    news_cat_roads: "Roads",
    news_cat_water: "Water",
    news_cat_power: "Lighting",
    news_cat_sanitation: "Sanitation",
    news_cat_general: "General",
    news_read_more: "Read bulletin",
    news_related_cta: "Report a related issue",
    news_empty_t: "No bulletins found",
    news_empty_d: "Try another ward or category filter.",
    news_post_summary: "Publish an official ward notice",
    news_post_title_en: "Headline (English)",
    news_post_title_hi: "Headline (Hindi, optional)",
    news_post_body: "Bulletin details",
    news_post_btn: "Publish Notice",
    news_published_ok: "Official notice published.",
  },

  hi: {
    // Workspace bar & nav
    ws_citizen: "नागरिक",
    ws_admin: "नगर प्रमुख",
    ws_dispatch: "डिस्पैच",
    ws_field: "फील्ड टीम",
    theme_dark: "डार्क",
    theme_light: "लाइट",
    brand_sub: "नागरिक शिकायत एवं जवाबदेही मंच",
    search_ph: "टिकट नंबर लिखें (जैसे SNW-4471)",
    btn_track: "खोजें",
    nav_home: "मुख्य पृष्ठ",
    nav_report: "शिकायत दर्ज करें",
    nav_track: "सार्वजनिक सूची",
    nav_news: "नागरिक समाचार",
    nav_login: "स्टाफ लॉगिन",
    nav_cta: "शिकायत दर्ज करें",
    skip_content: "मुख्य सामग्री पर जाएं",
    sign_out: "लॉग आउट",

    // Home, Editorial Hero
    hero_edition: "सार्वजनिक सेवा बहीखाता · लखनऊ वार्ड",
    hero_title: "एक बार शिकायत दर्ज करें। समाधान होने तक हर कदम देखें।",
    hero_slogan: "क्योंकि आप एक स्पष्ट उत्तर के हकदार हैं।",
    hero_lede: "सुनवाई सड़क के गड्ढे, बंद स्ट्रीटलाइट, जल रिसाव और कचरे की शिकायतों को सीधे सही वार्ड तक पहुँचाती है, और केस तभी बंद होता है जब नागरिक खुद सुधार की पुष्टि करें।",
    hero_cta_primary: "शिकायत दर्ज करें",
    hero_cta_secondary: "सार्वजनिक सूची देखें",
    hero_stat_verified: "प्रमाणित समाधान",
    hero_stat_avg: "औसत समय",
    hero_stat_overdue: "समय सीमा से अधिक",
    stat_days_unit: "दिन",
    ledger_live_kicker: "ताज़ा सार्वजनिक अभिलेख",
    ledger_head: "ताज़ा सार्वजनिक प्रविष्टियाँ",
    ledger_all: "पूरी सूची देखें",
    ledger_empty_title: "अभी कोई शिकायत नहीं है",
    ledger_empty_desc: "दर्ज की गई शिकायतें तुरंत यहाँ दिखाई देंगी।",
    ledger_awaiting_hint: "आपकी पुष्टि की प्रतीक्षा",
    ledger_click_verify: "समाधान जाँचें",

    // Home, Interactive Brand Story
    story_kicker: "सुनवाई का अर्थ",
    story_title: "सुनवाई: जहाँ हर आवाज़ को स्पष्ट उत्तर मिलता है",
    story_body: "अधिकांश ऐप्स केवल शिकायतें जमा करके छोड़ देते हैं। सुनवाई के प्रतीक चिह्न में बाईं रेखाएँ नागरिक की आवाज़ और दाईं रेखाएँ नगर निगम की कार्यवाही दर्शाती हैं; चक्र तभी पूरा होता है जब दोनों मिलें।",
    story_pulse_btn: "एक ध्वनि तरंग भेजें",
    story_phrase_1: "आप बोलते हैं। वार्ड सुनता है।",
    story_phrase_2: "हर चरण सार्वजनिक रिकॉर्ड में रहता है।",
    story_phrase_3: "नागरिक पुष्टि के बिना कोई केस बंद नहीं।",

    // Hero Animated Story Film
    film_tab_story: "कहानी वीडियो",
    film_tab_emblem: "जीवंत प्रतीक",
    film_play: "चलाएँ",
    film_pause: "रोकें",
    film_replay: "दोबारा",
    film_scene_1: "एक नागरिक सड़क पर चलते हुए एक खतरनाक गड्ढा देखता है।",
    film_scene_2: "वह कागज़ पर एक लंबी लिखित शिकायत तैयार करना शुरू करता है।",
    film_scene_3: "अधिकारी को सौंपते ही वह कागज़ उड़कर फाइलों के ढेर में गुम हो जाता है।",
    film_scene_4: "कागज़ों के पहाड़ से घिरा नगर प्रमुख थककर मेज़ पर सिर पटक लेता है।",
    film_scene_5: "अचानक वह जागता है और सुनवाई मोबाइल पोर्टल पर सब व्यवस्थित पाता है।",
    film_scene_6: "फोटो, स्थान, वार्ड आवंटन, लाइव स्थिति और नागरिक पुष्टि एक साथ सामने आते हैं।",
    film_scene_7: "अब नागरिक 30 सेकंड में ऑनलाइन रिपोर्ट कर सीधे सुनवाई पर ट्रैक करते हैं।",

    // Home, Process Rail
    flow_kicker: "प्रक्रिया",
    flow_title: "चार पारदर्शी चरण, कोई छुपी प्रक्रिया नहीं",
    step_1_t: "दर्ज करें",
    step_1_s: "फोटो व स्थान, बिना लॉगिन",
    step_2_t: "आवंटन",
    step_2_s: "सही वार्ड तक स्वतः पहुँचे",
    step_3_t: "समाधान",
    step_3_s: "समूहीकृत फील्ड टीम",
    step_4_t: "पुष्टि",
    step_4_s: "नागरिक द्वारा सत्यापित",
    step_1_h: "जहाँ खड़े हैं वहीं से तीस सेकंड में शिकायत दर्ज करें।",
    step_1_p: "बिना खाता बनाए फोटो जोड़ें, नक्शे पर स्थान तय करें और तुरंत अपना ट्रैकिंग नंबर प्राप्त करें।",
    step_1_cta: "शिकायत दर्ज करें",
    step_2_h: "शिकायत स्वतः सही वार्ड और विभाग को भेज दी जाती है।",
    step_2_p: "आस-पास की समान शिकायतें तुरंत दिखती हैं ताकि लोग डुप्लिकेट बनाने के बजाय समर्थन (अपवोट) कर सकें।",
    step_2_cta: "सूची देखें",
    step_3_h: "पास-पास की समस्याएँ एक ही यात्रा में हल करने के लिए जोड़ी जाती हैं।",
    step_3_p: "हर श्रेणी की स्पष्ट समय सीमा होती है। देरी होने पर शिकायत डैशबोर्ड पर स्वतः प्रमुख हो जाती है।",
    step_3_cta: "प्रगति देखें",
    step_4_h: "कोई भी विभाग अपने कार्य को स्वयं समाप्त घोषित नहीं कर सकता।",
    step_4_p: "पहले और बाद की फोटो पर नागरिक की स्वीकृति आवश्यक है। अधूरा काम तुरंत पुनः खुल जाता है।",
    step_4_cta: "सार्वजनिक सूची देखें",

    // Home, Principles
    why_kicker: "क्यों प्रभावी है",
    why_title: "नागरिकों और नगर निगम, दोनों के लिए निर्मित",
    p1_k: "सरल शुरुआत",
    p1_t: "हिंदी या अंग्रेजी में तुरंत रिपोर्ट करें",
    p1_d: "न पासवर्ड का झंझट, न जटिल फॉर्म। स्वतः स्थान पहचान से सही समस्या सही जगह पहुँचती है।",
    p2_k: "समन्वित कार्यवाही",
    p2_t: "फील्ड टीम के समय की बचत",
    p2_d: "आस-पास की शिकायतें जोड़ने से एक ही टीम एक चक्कर में कई काम समय पर निपटाती है।",
    p3_k: "स्वतंत्र सत्यापन",
    p3_t: "विश्वास जो प्रमाण पर टिका हो",
    p3_d: "वार्ड स्कोर केवल नागरिकों द्वारा प्रमाणित समाधानों से बनता है, दावों से नहीं।",

    // Home, Scoreboard
    score_kicker: "जवाबदेही सूचकांक",
    score_title: "वार्ड के अनुसार सिविक हेल्थ स्कोर",
    score_sub: "केवल नागरिक सत्यापित समाधानों पर आधारित, किसी असत्यापित दावे पर नहीं।",
    score_cta: "पूरा डैशबोर्ड देखें",
    legend_healthy: "उत्तम (70+)",
    legend_mod: "मध्यम (50 से 69)",
    legend_low: "ध्यान आवश्यक (<50)",

    // Footer
    footer_tagline: "क्योंकि आप एक स्पष्ट उत्तर के हकदार हैं।",
    footer_team: "टीम GIT BASH",
    footer_college: "देवांश पांडेय एवं लक्ष्या अग्निहोत्री · महाराणा प्रताप इंजीनियरिंग कॉलेज (046)",
    footer_nav_head: "मंच",
    footer_note: "स्मार्ट सिटीज़ एवं सार्वजनिक सेवा नागरिक जवाबदेही परियोजना।",

    // Status labels
    status_reported: "दर्ज",
    status_acknowledged: "स्वीकृत",
    status_in_progress: "प्रगति पर",
    status_resolved: "पुष्टि प्रतीक्षित",
    status_verified: "सत्यापित एवं बंद",
    status_overdue: "समय सीमा पार",

    // Categories
    cat_pothole: "सड़क का गड्ढा",
    cat_streetlight: "स्ट्रीटलाइट खराब",
    cat_garbage: "कचरा व सफाई",
    cat_water_leak: "जल रिसाव व नाली",
    cat_infra: "फुटपाथ व ढांचा",

    // Report Page
    report_kicker: "नागरिक शिकायत पटल",
    report_title: "नई शिकायत दर्ज करें",
    report_lede: "खाता बनाने की आवश्यकता नहीं। फोटो जोड़ें, नक्शे पर स्थान चुनें और ट्रैकिंग नंबर सुरक्षित रखें।",
    lbl_photo: "1. समस्या की फोटो",
    photo_drop_t: "फोटो चुनें या खींचें",
    photo_drop_s: "तेज़ अपलोड के लिए आकार स्वतः कम होगा",
    photo_ready: "फोटो जुड़ गई",
    suggested_cat: "सुझाई गई श्रेणी:",
    ai_breakdown_title: "सुझाई गई श्रेणी विश्लेषण",
    ai_breakdown_note: "श्रेणी बदलने के लिए किसी भी बार पर क्लिक करें।",
    ai_breakdown_vision: "श्रेणी बदलने के लिए किसी भी बार पर क्लिक करें।",
    letter_scan_btn: "हस्तलिखित पत्र स्कैन करें",
    letter_lang_auto: "ऑटो (हिंदी + अंग्रेजी)",
    letter_reading: "आपका पत्र पढ़ा जा रहा है…",
    letter_translating: "स्पष्ट अंग्रेजी में अनुवाद हो रहा है…",
    letter_done: "तैयार, सबमिट करने से पहले नीचे जाँच या सुधार करें",
    letter_original_lbl: "पत्र से पढ़ा गया मूल पाठ (संपादन योग्य)",
    letter_retranslate_btn: "दोबारा अंग्रेजी में बदलें",
    letter_rescan_btn: "दूसरा पत्र स्कैन करें",
    letter_empty_err: "स्पष्ट पाठ नहीं पढ़ा जा सका। सीधी रोशनी में साफ़ फोटो लें या हाथ से लिखें।",
    letter_tip_local: "",
    letter_tip_vision: "",
    lr_title: "पत्र वाचक",
    lr_orig: "मूल फोटो",
    lr_enh: "सुधारी गई फोटो",
    lr_ph: "किसी भी गलत पढ़े गए शब्द को सुधारें और 'दोबारा अंग्रेजी में बदलें' पर क्लिक करें…",
    lr_engine_trocr: "पत्र वाचक",
    lr_engine_vision: "पत्र वाचक",
    lr_engine_neural: "पत्र वाचक",
    lr_engine_local: "पत्र वाचक",
    lr_clarity_suffix: "% स्पष्टता",
    lr_reading_vision: "आपका पत्र पढ़ा जा रहा है…",
    lr_reading_neural: "आपका पत्र पढ़ा जा रहा है…",
    lr_warn_title_local: "कृपया पाठ की जाँच करें",
    lr_warn_title_empty: "पत्र स्पष्ट रूप से नहीं पढ़ा जा सका",
    lr_warn_desc: "लिखावट कुछ अस्पष्ट थी, इसलिए आपका विवरण बदला नहीं गया है। नीचे का पाठ सुधारकर 'दोबारा अंग्रेजी में बदलें' पर क्लिक करें।",
    lr_review_prompt: "नीचे का पाठ जाँचें या सुधारें, फिर 'दोबारा अंग्रेजी में बदलें' पर क्लिक करें।",
    lr_low_toast: "कुछ शब्द अस्पष्ट थे। आगे बढ़ने से पहले जाँच लें।",
    lr_tip_neural: "",
    lr_retranslate_fail: "अनुवाद विफल रहा।",
    lr_scan_fail: "पत्र स्कैन नहीं हो सका।",
    lbl_desc: "2. संक्षिप्त विवरण",
    desc_ph: "समस्या और पास के स्थान चिह्न के बारे में लिखें…",
    lbl_location: "3. सटीक स्थान",
    btn_use_gps: "मेरा स्थान लें",
    lbl_pin: "चुना गया पिन:",
    lbl_pin_hint: "स्थान बदलने के लिए पिन को खिसकाएं।",
    lbl_ward: "नगर निगम वार्ड",
    lbl_category: "समस्या का प्रकार",
    dup_title: "पास में पहले से ऐसी शिकायत दर्ज है",
    dup_upvote_btn: "मौजूदा शिकायत का समर्थन करें",
    btn_submit_report: "शिकायत दर्ज करें",
    submitting: "दर्ज हो रही है…",
    success_badge: "पंजीकृत",
    success_title: "आपकी शिकायत सार्वजनिक रिकॉर्ड में दर्ज हो गई है",
    success_id_lbl: "ट्रैकिंग नंबर:",
    success_track_btn: "प्रगति देखें",
    success_another_btn: "एक और शिकायत दर्ज करें",

    // Track Page
    track_kicker: "सार्वजनिक रिकॉर्ड",
    track_title: "नागरिक शिकायत सूची",
    track_lede: "सभी दर्ज शिकायतें देखें, वार्ड या स्थिति से छाँटें, पास की शिकायतों का समर्थन करें या नक्शे पर देखें।",
    search_ledger_ph: "टिकट नंबर या शब्द खोजें…",
    opt_all_wards: "सभी वार्ड",
    opt_all_issues: "सभी श्रेणियाँ",
    opt_all_statuses: "सभी स्थितियाँ",
    view_list: "सूची",
    view_map: "नक्शा",
    btn_prev: "पिछला",
    btn_next: "अगला",
    lbl_target: "लक्ष्य:",
    empty_ledger_t: "कोई रिकॉर्ड नहीं मिला",
    empty_ledger_d: "फ़िल्टर साफ़ करें या किसी अन्य शब्द से खोजें।",
    btn_clear_filters: "फ़िल्टर हटाएँ",
    btn_view_details: "विवरण देखें",
    modal_before: "पहले",
    modal_after: "बाद में",
    modal_timeline: "कार्रवाई इतिहास",
    modal_confirm_h: "नागरिक सत्यापन",
    modal_confirm_p: "वार्ड ने इसे हल बताया है। स्थायी रूप से बंद करने के लिए पुष्टि करें या अधूरा होने पर पुनः खोलें।",
    btn_confirm_fix: "समाधान की पुष्टि करें",
    btn_reopen_issue: "पुनः खोलें",

    // Admin Dashboard
    admin_kicker: "नगर निगम निगरानी",
    admin_title: "वार्ड जवाबदेही डैशबोर्ड",
    admin_sub: "सभी वार्डों का समेकित विवरण",
    admin_live: "लाइव अपडेट",
    btn_export_pdf: "रिपोर्ट डाउनलोड (PDF)",
    kpi_verified: "प्रमाणित समाधान",
    kpi_verified_s: "नागरिक-सत्यापित",
    kpi_avg: "औसत समय",
    kpi_avg_s: "बंद होने के दिन",
    kpi_reopen: "पुनः खोलने की दर",
    kpi_reopen_s: "विवादित मामले",
    kpi_overdue: "समय सीमा पार",
    kpi_overdue_s: "कार्रवाई आवश्यक",
    rank_title: "वार्ड रैंकिंग",
    th_rank: "क्रम",
    th_ward: "वार्ड",
    th_score: "स्कोर",
    th_open: "खुले",
    th_reopen: "पुनः खुले",
    th_overdue: "विलंबित",
    th_trend: "प्रवृत्ति",
    hotspots_title: "उभरते हॉटस्पॉट",
    hotspots_sub: "वे क्षेत्र जहाँ हाल ही में शिकायतें बढ़ रही हैं।",
    btn_assign_crew: "टीम भेजें",
    overdue_title: "समय सीमा पार रजिस्टर",
    th_ticket: "टिकट",
    th_issue: "समस्या",
    th_type: "प्रकार",
    th_action: "कार्यवाई",
    btn_open: "खोलें",
    no_overdue: "सभी खुली शिकायतें अपनी समय सीमा के भीतर हैं।",
    sys_summary: "सिस्टम स्थिति और बैकअप",

    // Dispatch & Field Crew
    dispatch_kicker: "संचालन पटल",
    dispatch_title: "डिस्पैच एवं मार्ग समूह",
    dispatch_sub: "पास की शिकायतों को एक मार्ग में जोड़ने से टीम एक चक्कर में अधिक कार्य पूरा करती है।",
    dispatch_savings: "लगभग 62% यात्रा समय की बचत",
    crews_title: "सक्रिय फील्ड टीमें",
    queue_title: "खुला डिस्पैच बोर्ड",
    route_title: "समूहीकृत मार्ग नक्शा",
    btn_send_route: "टीम को मार्ग भेजें",
    field_brand: "सुनवाई फील्ड",
    btn_phone_frame: "मोबाइल दृश्य",
    btn_start_work: "कार्य शुरू करें",
    btn_upload_proof: "प्रमाण फोटो अपलोड करें",
    awaiting_citizen: "नागरिक पुष्टि की प्रतीक्षा",

    // Login
    login_kicker: "अधिकृत स्टाफ",
    login_title: "स्टाफ साइन इन",
    login_sub: "अपना वार्ड डैशबोर्ड या फील्ड कार्य सूची खोलें।",
    lbl_username: "यूज़रनेम",
    lbl_password: "पासवर्ड",
    ph_username: "यूज़रनेम दर्ज करें",
    ph_password: "पासवर्ड दर्ज करें",
    btn_signin: "लॉग इन करें",
    signing_in: "प्रवेश हो रहा है…",

    // Civic News & Ward Bulletins
    news_kicker: "वार्ड सूचनाएँ एवं परामर्श",
    news_title: "नागरिक समाचार",
    news_sub: "आपके वार्ड से जुड़ी आधिकारिक सूचनाएँ, रखरखाव जानकारी और स्थानीय नागरिक अपडेट।",
    news_all_link: "सभी सूचनाएँ",
    news_official_tag: "आधिकारिक सूचना",
    news_desk_tag: "नागरिक डेस्क",
    news_citywide: "सभी वार्ड · शहरव्यापी",
    news_sample_note: "सार्वजनिक समाचार माध्यमों से लाइव स्थानीय सुर्खियाँ और आधिकारिक वार्ड सूचनाएँ।",
    news_source_link: "मूल समाचार पढ़ें ↗",
    news_offline_note: "लाइव समाचार फ़ीड अस्थायी रूप से उपलब्ध नहीं है। अभी केवल वार्ड अधिकारियों द्वारा जारी आधिकारिक सूचनाएँ दिख रही हैं।",
    news_cat_all: "सभी",
    news_cat_notice: "सूचनाएँ",
    news_cat_roads: "सड़कें",
    news_cat_water: "जल व नाली",
    news_cat_power: "प्रकाश",
    news_cat_sanitation: "सफाई",
    news_cat_general: "सामान्य",
    news_read_more: "पूरा पढ़ें",
    news_related_cta: "संबंधित शिकायत दर्ज करें",
    news_empty_t: "कोई समाचार नहीं मिला",
    news_empty_d: "अन्य वार्ड या श्रेणी चुनकर देखें।",
    news_post_summary: "नई आधिकारिक वार्ड सूचना जारी करें",
    news_post_title_en: "शीर्षक (English)",
    news_post_title_hi: "शीर्षक (हिंदी, वैकल्पिक)",
    news_post_body: "सूचना का विवरण",
    news_post_btn: "सूचना प्रकाशित करें",
    news_published_ok: "आधिकारिक सूचना प्रकाशित हो गई।",
  },
};

function sunwaiGetLang() {
  return localStorage.getItem("sunwai_lang") === "hi" ? "hi" : "en";
}

function sunwaiT(key) {
  const lang = sunwaiGetLang();
  return (SUNWAI_DICT[lang] && SUNWAI_DICT[lang][key]) || SUNWAI_DICT.en[key] || key;
}

function sunwaiCategoryLabel(categoryId) {
  return sunwaiT(`cat_${categoryId}`);
}

function sunwaiSetLang(lang) {
  const safe = lang === "hi" ? "hi" : "en";
  localStorage.setItem("sunwai_lang", safe);
  document.documentElement.lang = safe;
  sunwaiApplyI18n();
  // Also refresh theme toggle button label in the new language
  if (typeof sunwaiApplyTheme === "function") {
    sunwaiApplyTheme(document.documentElement.getAttribute("data-theme") || "light");
  }
  document.dispatchEvent(new CustomEvent("sunwai:langchange", { detail: { lang: safe } }));
}

function sunwaiApplyI18n() {
  const lang = sunwaiGetLang();
  const dict = SUNWAI_DICT[lang] || SUNWAI_DICT.en;
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    if (dict[key] !== undefined) el.textContent = dict[key];
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (dict[key] !== undefined) el.setAttribute("placeholder", dict[key]);
  });

  document.querySelectorAll("[data-i18n-title]").forEach(el => {
    const key = el.getAttribute("data-i18n-title");
    if (dict[key] !== undefined) el.setAttribute("title", dict[key]);
  });

  document.querySelectorAll(".lang-toggle button").forEach(btn => {
    const isActive = btn.getAttribute("data-lang") === lang;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

// Wire listeners immediately even if script runs after DOMContentLoaded
function sunwaiBindLangToggle() {
  sunwaiApplyI18n();
  document.querySelectorAll(".lang-toggle button").forEach(btn => {
    if (btn.dataset.langBound === "1") return;
    btn.dataset.langBound = "1";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      sunwaiSetLang(btn.getAttribute("data-lang"));
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", sunwaiBindLangToggle);
} else {
  sunwaiBindLangToggle();
}
