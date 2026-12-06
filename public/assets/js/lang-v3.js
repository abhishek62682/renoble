/* index-v3 only: English / Hindi switch. Must run before the animation scripts, which split the text. */
(function () {
  "use strict";

  var KEY = "renoble-lang";
  var asked = new URLSearchParams(location.search).get("lang");
  var lang = asked;
  try {
    if (asked) localStorage.setItem(KEY, asked);
    else lang = localStorage.getItem(KEY);
  } catch (e) {}
  lang = lang === "hi" ? "hi" : "en";

  var menu = document.querySelector(".v2-dd--lang");
  if (menu) {
    Array.prototype.forEach.call(menu.querySelectorAll("a[data-lang]"), function (a) {
      if (a.getAttribute("data-lang") === lang) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var next = a.getAttribute("data-lang");
        if (next === lang) return;
        try { localStorage.setItem(KEY, next); } catch (err) {}
        var url = new URL(location.href);
        url.searchParams.set("lang", next);
        location.assign(url.href);
      });
    });
  }

  if (lang !== "hi") return;

  var HI = {
    /* announcement + navbar */
    "New": "नया",
    "Custom websites on a monthly plan, no big upfront cost": "मंथली प्लान पर कस्टम वेबसाइट, बिना बड़े अपफ्रंट खर्च के",
    "Services": "सेवाएँ",
    "Website development": "वेबसाइट डेवलपमेंट",
    "Mobile app development": "मोबाइल ऐप डेवलपमेंट",
    "Logo and branding": "लोगो और ब्रांडिंग",
    "Company": "कंपनी",
    "About us": "हमारे बारे में",
    "Testimonials": "क्लाइंट्स की राय",
    "FAQ": "सवाल-जवाब",
    "Contact": "संपर्क",
    "Pricing": "कीमत",
    "English": "English",
    "Book a call": "कॉल बुक करें",

    /* hero */
    "Digital Development Agency": "डिजिटल डेवलपमेंट एजेंसी",
    "Crafting": "हम बनाते हैं",
    "Next-Gen": "नेक्स्ट-जेन",
    "Web Experiences": "वेब अनुभव",
    "Helping businesses stand out in crowded markets through thoughtful website design and development": "सोच-समझकर बनाए गए वेबसाइट डिज़ाइन और डेवलपमेंट से हम बिज़नेस को भीड़ में अलग पहचान दिलाते हैं",
    "Book a Call": "कॉल बुक करें",
    "Discover Services": "सेवाएँ देखें",

    /* about + tag strip */
    "We": "हम",
    "Building brands that grow online.": "ऑनलाइन बढ़ने वाले ब्रांड बनाते हैं।",
    "are a web & app": "एक वेब और ऐप",
    "development studio dedicated": "डेवलपमेंट स्टूडियो हैं, जो",
    "to build your next": "बनाता है आपकी अगली",
    "Work with us": "साथ काम करें",
    "website": "वेबसाइट",
    "Custom Design": "कस्टम डिज़ाइन",
    "Mobile-First": "मोबाइल-फ़र्स्ट",
    "SEO-Ready": "SEO के लिए तैयार",
    "Fast Loading": "तेज़ लोडिंग",
    "Ongoing Support": "लगातार सपोर्ट",
    "Business-Focused": "बिज़नेस पर फ़ोकस",
    "Free Consultation": "मुफ़्त सलाह",

    "Why Us": "हम क्यों",
    "Work": "काम",
    "Reviews": "समीक्षाएँ",
    /* services */
    "Websites, mobile apps and branding crafted by one team to help your business stand out and grow online.": "वेबसाइट, मोबाइल ऐप और ब्रांडिंग, एक ही टीम से, ताकि आपका बिज़नेस सबसे अलग दिखे और ऑनलाइन आगे बढ़े।",
    "Creative": "क्रिएटिव",
    "Beyond": "आम एजेंसी से",
    "Typical Agencies": "कहीं आगे",
    "Frequently": "अक्सर",
    "Asked Questions": "पूछे गए सवाल",
    "Genuine": "सच्ची",
    "Client Voices": "ग्राहकों की राय",
    "Our Digital": "हमारी डिजिटल",
    "Our": "हमारी",
    "Digital Services": "डिजिटल सेवाएँ",
    "Custom Website Development": "कस्टम वेबसाइट डेवलपमेंट",
    "Mobile App Development": "मोबाइल ऐप डेवलपमेंट",
    "Logo & Branding": "लोगो और ब्रांडिंग",

    "Fast, custom-built websites for businesses, designed to earn trust and turn visitors into customers.": "बिज़नेस के लिए तेज़, कस्टम वेबसाइट, जो भरोसा जीतें और विज़िटर्स को ग्राहक बनाएँ।",
    "Custom design, built from scratch": "शुरू से बना कस्टम डिज़ाइन",
    "Responsive on every device": "हर डिवाइस पर रेस्पॉन्सिव",
    "SEO set up from day one": "पहले दिन से SEO सेटअप",
    "Easy-to-update CMS where needed": "ज़रूरत पर आसानी से अपडेट होने वाला CMS",
    "iOS and Android apps with clean interfaces and solid engineering, from first prototype to launch.": "साफ़ इंटरफ़ेस और मज़बूत इंजीनियरिंग वाले iOS और Android ऐप्स, पहले प्रोटोटाइप से लॉन्च तक।",
    "iOS and Android apps": "iOS और Android ऐप्स",
    "Clean, simple interfaces": "साफ़, आसान इंटरफ़ेस",
    "From first prototype to launch": "पहले प्रोटोटाइप से लॉन्च तक",
    "Built to grow with your business": "आपके बिज़नेस के साथ बढ़ने के लिए बना",
    "A logo, colours and type that make your business look as good as the work you do.": "लोगो, रंग और फ़ॉन्ट जो आपके बिज़नेस को आपके काम जितना बेहतरीन दिखाएँ।",
    "Logo with primary and secondary variations": "प्राइमरी और सेकेंडरी वेरिएशन के साथ लोगो",
    "Brand colours and typography": "ब्रांड के रंग और टाइपोग्राफ़ी",

    /* why choose us */
    "We're not your": "हम कोई आम",
    "typical agency.": "एजेंसी नहीं।",
    "We skip the buzzwords and one-size-fits-all templates to build websites that actually work for your business.": "हम भारी-भरकम शब्दों और एक जैसे टेम्पलेट से दूर रहकर ऐसी वेबसाइट बनाते हैं जो सच में आपके बिज़नेस के काम आए।",
    "Sell what's trendy": "सिर्फ़ ट्रेंड बेचना",
    "Unclear timelines": "अस्पष्ट समय-सीमा",
    "Hidden costs": "छिपे हुए खर्च",
    "Template work": "टेम्पलेट वाला काम",
    "Slow replies": "देर से जवाब",
    "Other agencies": "दूसरी एजेंसियाँ",
    "Other agencies overwhelm you with buzzwords, take months to deliver, and leave you with a site you can't update.": "दूसरी एजेंसियाँ आपको भारी शब्दों में उलझाती हैं, काम में महीने लगाती हैं और ऐसी साइट देती हैं जिसे आप अपडेट नहीं कर सकते।",
    "Built for your goals": "आपके लक्ष्य के लिए",
    "Done with you": "आपके साथ मिलकर",
    "Transparent process": "पारदर्शी प्रक्रिया",
    "Real results": "असली नतीजे",
    "Fixed pricing": "तय कीमत",
    "At Renoble, we use simple language, deliver results in weeks, and build websites that work for you from day one.": "Renoble में हम आसान भाषा बोलते हैं, कुछ ही हफ़्तों में नतीजे देते हैं और ऐसी वेबसाइट बनाते हैं जो पहले दिन से आपके काम आए।",

    /* showcase */
    "Design in": "डिज़ाइन",
    "Motion": "गतिमान",
    "Exploring ideas through": "रोज़ के डिज़ाइन अभ्यास से",
    "daily design practice": "नए आइडिया की खोज",
    "Hero section ideas we explore as part of our creative process.": "अपनी रचनात्मक प्रक्रिया में हम ये हीरो सेक्शन आइडिया आज़माते हैं।",
    "View all work": "सारा काम देखें",
    "Digital studio hero: get a design like this": "डिजिटल स्टूडियो हीरो: ऐसा डिज़ाइन पाएँ",
    "Architecture hero: get a design like this": "आर्किटेक्चर हीरो: ऐसा डिज़ाइन पाएँ",
    "Business software hero: get a design like this": "बिज़नेस सॉफ़्टवेयर हीरो: ऐसा डिज़ाइन पाएँ",
    "Cafe hero: get a design like this": "कैफ़े हीरो: ऐसा डिज़ाइन पाएँ",
    "Solutions hero: get a design like this": "सॉल्यूशन्स हीरो: ऐसा डिज़ाइन पाएँ",
    "App platform hero: get a design like this": "ऐप प्लेटफ़ॉर्म हीरो: ऐसा डिज़ाइन पाएँ",
    "Get a design like this": "ऐसा डिज़ाइन पाएँ",
    "Scroll": "स्क्रॉल करें",

    /* pricing */
    "Flexible": "आसान",
    "Pricing Plans": "प्राइसिंग प्लान",
    "Discover our flexible pricing plans designed to fit your budget, providing clear and competitive rates for all our services.": "आपके बजट के हिसाब से बने हमारे आसान प्लान देखें, जिनमें हर सेवा की साफ़ और किफ़ायती कीमत है।",
    "Monthly Website Development": "मासिक वेबसाइट डेवलपमेंट",
    "Subscription": "सब्सक्रिप्शन",
    "We build your website and keep it up to date as your business grows.": "हम आपकी वेबसाइट बनाते हैं और बिज़नेस बढ़ने के साथ उसे अपडेट रखते हैं।",
    "Starting at": "शुरुआती कीमत",
    "/month": "/महीना",
    "/project": "/प्रोजेक्ट",
    "What's included": "क्या-क्या शामिल है",
    "Custom website design & development": "कस्टम वेबसाइट डिज़ाइन और डेवलपमेंट",
    "Hosting and technical maintenance": "होस्टिंग और तकनीकी रखरखाव",
    "Continuous website updates": "वेबसाइट के लगातार अपडेट",
    "One active request at a time": "एक समय पर एक सक्रिय अनुरोध",
    "Revisions and ongoing support": "बदलाव और लगातार सपोर्ट",
    "SEO optimization": "SEO ऑप्टिमाइज़ेशन",
    "Performance improvements": "परफ़ॉर्मेंस में सुधार",
    "Book a 15-Minute Call": "15 मिनट की कॉल बुक करें",
    "One-Time Website Project": "एक बार का वेबसाइट प्रोजेक्ट",
    "Fixed Price": "तय कीमत",
    "We design and develop a custom website tailored to your business goals.": "हम आपके बिज़नेस लक्ष्यों के अनुसार कस्टम वेबसाइट डिज़ाइन और डेवलप करते हैं।",
    "Custom website design": "कस्टम वेबसाइट डिज़ाइन",
    "Responsive development": "रिस्पॉन्सिव डेवलपमेंट",
    "Up to 5 standard pages": "5 सामान्य पेज तक",
    "CMS integration, where applicable": "ज़रूरत के अनुसार CMS इंटीग्रेशन",
    "Animations and interactions": "एनिमेशन और इंटरैक्शन",
    "SEO setup": "SEO सेटअप",
    "2 rounds of revisions": "बदलाव के 2 राउंड",
    "14 days of post-launch bug support": "लॉन्च के बाद 14 दिन का बग सपोर्ट",
    "Branding": "ब्रांडिंग",
    "We create a distinctive brand identity that reflects your vision and sets your business apart.": "हम ऐसी अलग ब्रांड पहचान बनाते हैं जो आपकी सोच दिखाए और आपके बिज़नेस को सबसे अलग करे।",
    "Custom logo design": "कस्टम लोगो डिज़ाइन",
    "Primary and secondary logo variations": "मुख्य और सहायक लोगो के रूप",
    "Brand colors and typography": "ब्रांड के रंग और फ़ॉन्ट",
    "Complete visual identity": "पूरी विज़ुअल पहचान",
    "Brand guidelines": "ब्रांड गाइडलाइन",
    "Business card and social media assets": "बिज़नेस कार्ड और सोशल मीडिया सामग्री",
    "Premium brand mockups": "प्रीमियम ब्रांड मॉकअप",
    "Final high-resolution files": "अंतिम हाई-रेज़ोल्यूशन फ़ाइलें",

    /* common questions */
    "Common": "आम",
    "Questions": "सवाल",
    "What types of development services do you offer?": "आप किस तरह की डेवलपमेंट सेवाएँ देते हैं?",
    "We provide a wide range of development services including web development, mobile app development, custom software solutions, API integration, support and maintenance.": "हम कई तरह की डेवलपमेंट सेवाएँ देते हैं, जैसे वेब डेवलपमेंट, मोबाइल ऐप डेवलपमेंट, कस्टम सॉफ़्टवेयर, API इंटीग्रेशन, सपोर्ट और रखरखाव।",
    "How do you ensure the quality of your projects?": "आप अपने प्रोजेक्ट की क्वालिटी कैसे पक्की करते हैं?",
    "We ensure quality through rigorous testing, code reviews, and adherence to best practices in development. Our senior developers oversee all projects to maintain high standards.": "हम गहन टेस्टिंग, कोड रिव्यू और डेवलपमेंट के बेहतरीन तरीकों से क्वालिटी पक्की करते हैं। ऊँचा स्तर बनाए रखने के लिए हमारे सीनियर डेवलपर हर प्रोजेक्ट पर नज़र रखते हैं।",
    "What is your development process like?": "आपकी डेवलपमेंट प्रक्रिया कैसी है?",
    "Our process involves initial consultation, planning, design, development, testing, and deployment. We follow Agile methodologies to ensure flexibility and responsiveness.": "हमारी प्रक्रिया में शुरुआती सलाह, प्लानिंग, डिज़ाइन, डेवलपमेंट, टेस्टिंग और लॉन्च शामिल हैं। लचीलेपन और तेज़ प्रतिक्रिया के लिए हम Agile तरीका अपनाते हैं।",
    "Can you work with existing platforms?": "क्या आप मौजूदा प्लेटफ़ॉर्म पर काम कर सकते हैं?",
    "Yes, we can integrate new solutions with your existing platforms or upgrade legacy systems to improve performance and functionality.": "हाँ, हम नए समाधान आपके मौजूदा प्लेटफ़ॉर्म से जोड़ सकते हैं या पुराने सिस्टम अपग्रेड करके उनकी परफ़ॉर्मेंस और सुविधाएँ बेहतर कर सकते हैं।",
    "How do you handle project timelines?": "आप प्रोजेक्ट की समय-सीमा कैसे संभालते हैं?",
    "We create detailed project timelines with clear milestones. Our project managers ensure deadlines are met by coordinating all phases of the development process.": "हम साफ़ पड़ावों वाली विस्तृत समय-सीमा बनाते हैं। हमारे प्रोजेक्ट मैनेजर हर चरण में तालमेल रखकर समय पर काम पूरा करवाते हैं।",
    "How often will I receive updates on the project?": "मुझे प्रोजेक्ट के अपडेट कितनी बार मिलेंगे?",
    "We provide regular updates based on the plan you choose, ranging from bi-weekly to every 2 days, ensuring you are informed about progress and any issues that arise.": "आपके चुने प्लान के अनुसार हम हर दो हफ़्ते से लेकर हर 2 दिन तक नियमित अपडेट देते हैं, ताकि आपको प्रगति और हर समस्या की जानकारी रहे।",

    /* testimonials */
    "Voices from": "क्या कहते हैं",
    "Our Clients": "हमारे क्लाइंट्स",
    "The website looks exactly like our brand 🙌": "वेबसाइट बिल्कुल हमारे ब्रांड जैसी दिखती है 🙌",
    "Your team listened carefully and built exactly what we had in mind.": "आपकी टीम ने ध्यान से सुना और ठीक वही बनाया जो हमारे मन में था।",
    "Glad you're happy with the results!": "खुशी है कि आपको नतीजे पसंद आए!",
    "Founder at Space4You": "फ़ाउंडर, Space4You",
    "Renoble is a genuinely great team to work with. Even remotely, their professionalism and attention to detail came through in everything they did.": "Renoble के साथ काम करना सच में शानदार रहा। दूर से काम करते हुए भी उनका पेशेवर रवैया और बारीकियों पर ध्यान हर काम में दिखा।",
    "They did a splendid job for my website, delivered it within a week. Everyone is already giving me compliments!": "उन्होंने मेरी वेबसाइट पर बेहतरीन काम किया और एक हफ़्ते में दे दी। सब लोग अभी से तारीफ़ कर रहे हैं!",
    "All thanks to Renoble! 10/10 recommended to everyone out there.": "इसका पूरा श्रेय Renoble को! सभी के लिए 10/10 की सिफ़ारिश।",
    "Thank you so much, Siddhant! 🙏": "बहुत-बहुत धन्यवाद, Siddhant! 🙏",
    "Founder at Speight Designs": "फ़ाउंडर, Speight Designs",
    "Excellent experience! A professional, modern and user-friendly website.": "बेहतरीन अनुभव! एक प्रोफ़ेशनल, आधुनिक और इस्तेमाल में आसान वेबसाइट।",
    "The custom admin panel works like a mini-CRM and makes managing enquiries so much easier.": "कस्टम एडमिन पैनल एक छोटे CRM की तरह काम करता है और पूछताछ संभालना बहुत आसान बना देता है।",
    "Thank you, Apoorv! 🙏": "धन्यवाद, Apoorv! 🙏",
    "Client Relations Head, Print Printers": "क्लाइंट रिलेशन्स हेड, Print Printers",
    "Extremely happy with the website! Clean, professional and user-friendly.": "वेबसाइट से बेहद खुश हैं! साफ़-सुथरी, प्रोफ़ेशनल और इस्तेमाल में आसान।",
    "It beautifully reflects our vision and has given us a more professional identity.": "यह हमारी सोच को खूबसूरती से दिखाती है और इसने हमें ज़्यादा प्रोफ़ेशनल पहचान दी है।",
    "Thank you so much! 🙏": "बहुत-बहुत धन्यवाद! 🙏",
    "Founder, Proyakh Social Foundation": "फ़ाउंडर, Proyakh Social Foundation",

    /* contact form */
    "Got a project": "कोई प्रोजेक्ट",
    "in mind?": "सोच रहे हैं?",
    "Let's make something happen together": "आइए, मिलकर कुछ बनाते हैं",
    "Your Name": "आपका नाम",
    "Enter your Name": "अपना नाम लिखें",
    "Your Email": "आपका ईमेल",
    "Enter the Email": "अपना ईमेल लिखें",
    "Mobile Number": "मोबाइल नंबर",
    "Enter your Mobile Number": "अपना मोबाइल नंबर लिखें",
    "Project Description": "प्रोजेक्ट की जानकारी",
    "Type Here...": "यहाँ लिखें...",
    "Please wait...": "कृपया रुकें...",
    "Send Now!": "अभी भेजें!",
    "Sending...": "भेजा जा रहा है...",
    "Your message has been sent": "आपका संदेश भेज दिया गया है",
    "You can expect a response within 24 hours.": "आपको 24 घंटे के अंदर जवाब मिल जाएगा।",
    "Oops, something went wrong! Try again.": "कुछ गड़बड़ हो गई! फिर से कोशिश करें।",
    "Something went wrong. Please try again.": "कुछ गड़बड़ हो गई। कृपया फिर से कोशिश करें।",
    "Please enter your name.": "कृपया अपना नाम लिखें।",
    "Please enter a valid email address.": "कृपया सही ईमेल पता लिखें।",
    "Please enter a valid 10-digit mobile number.": "कृपया 10 अंकों का सही मोबाइल नंबर लिखें।",
    "Please tell us how we can help.": "कृपया बताएँ कि हम कैसे मदद कर सकते हैं।",

    /* footer + floating button */
    "All Rights Reserved": "सर्वाधिकार सुरक्षित",
    "Privacy Policy": "गोपनीयता नीति",
    "Terms & Conditions": "नियम और शर्तें",
    "Studio info": "स्टूडियो की जानकारी",
    "Start a project": "प्रोजेक्ट शुरू करें",
    "Book a free call": "मुफ़्त कॉल बुक करें"
  };

  var ATTRS = ["placeholder", "data-wait"];

  function lookup(value) {
    var key = value.replace(/\s+/g, " ").trim();
    return Object.prototype.hasOwnProperty.call(HI, key) ? HI[key] : null;
  }

  function textNode(node) {
    var hi = lookup(node.nodeValue);
    if (hi === null) return;
    var next = node.nodeValue.match(/^\s*/)[0] + hi + node.nodeValue.match(/\s*$/)[0];
    if (next !== node.nodeValue) node.nodeValue = next;
  }

  function attr(el, name) {
    var value = el.getAttribute(name);
    if (value === null) return;
    var hi = lookup(value);
    if (hi !== null && hi !== value) el.setAttribute(name, hi);
  }

  function translate(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE|svg)$/.test(root.nodeName)) return;
    ATTRS.forEach(function (name) { attr(root, name); });
    if (root.matches('input[type="submit"]')) attr(root, "value");
    if (root.matches(".sc-links a")) attr(root, "data-name");
    Array.prototype.forEach.call(root.childNodes, translate);
  }

  document.documentElement.lang = "hi";
  translate(document.body);
  var label = menu && menu.querySelector(".v2-dd__btn span");
  if (label) label.textContent = "हिन्दी";

  /* words the headline rotates through (read by hero-rotator-v3.js) */
  window.v3HeroWords = ["नेक्स्ट-जेन", "शानदार", "तेज़", "दमदार"];

  /* the contact form writes its status messages after the page has loaded */
  var form = document.getElementById("contact-form-block");
  if (form) {
    new MutationObserver(function (changes) {
      changes.forEach(function (change) {
        if (change.type === "attributes") attr(change.target, "value");
        Array.prototype.forEach.call(change.addedNodes, translate);
      });
    }).observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ["value"] });
  }
})();
