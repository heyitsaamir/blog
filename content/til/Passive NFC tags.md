---
publish: true
date: 2026-12-02
title: Passive NFC tags
excerpt: "Passive NFC tags have no battery: the reader's coil induces enough current to power the tag's tiny processor and read back its memory."
slug:
tags: []
---
I recently got a [brick](https://getbrick.com/?nbt=nb%3Aadwords%3Ag%3A22554585833%3A178889132585%3A751962809734&nb_adtype=&nb_kwd=brick&nb_ti=aud-2419028133729:kwd-10060531&nb_mi=&nb_pc=&nb_pi=&nb_ppi=&nb_placement=&nb_li_ms=&nb_lp_ms=&nb_fii=&nb_ap=&nb_mt=butm_campaign=google_brand&gad_source=1&gad_campaignid=22554585833&gbraid=0AAAAA-Z25K1lCx6QdeK5b9rOxqB0bBDlz&gclid=CjwKCAiAoL_YBhAnEiwADSU8EjDrrM9I_K9f9g0P9A8TZTBFk0C0y8yj_XSvBK5qKsnMNtekSrb8cRoCIV8QAvD_BwE) to control my phone usage. It uses NFC Tags as a key to lock or unlock apps on your phone. I was wondering if I would need to charge this device but remembered that nfc devices don’t need any batteries. 

Turns out that in NFC systems, there are two parts of the system, the initiator and the target. The initiator has a coil and access to a power source like a battery. The actual NFC tag (at least a passive one) does not.

The initiator runs an oscillating current through its coil at about 13 MHz . When it does this, it creates an electromagnetic field around it. When you bring the coil close to an NFC tag it induces a current through the a coil in the nfc tag which allows it to modulate the field. 

This electric field provides the target with a current which operates a very simple professor. A simple processor has a bunch of flip flops (to keep state), a number of logic gates and a tiny flash memory (few bytes to few KB). 

So when the reader comes close to the target, it begins a clock and that initiates a protocol that's in the NFC specification. Once that's done, eventually the reader sends a READ command to the target. And the target, which holds a tiny flash memory, sends the actual value to the reader.