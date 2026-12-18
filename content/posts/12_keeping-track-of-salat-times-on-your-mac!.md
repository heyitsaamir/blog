---
title: Keeping track of Salat Times - on your mac!
excerpt: "Why I built SalatTimesBar, a tiny menu bar app for prayer times on the Mac, and the surprisingly hard parts: notarization and auto-updates."
date: '2025-04-06T05:33:26Z'
tags: []
---
Muslims are expected to pray 5 times a day. The times for the start of each prayer depend on the angle of the sun relative to where you life. So these are constantly changing depending on the the location and time of the day<sup>1</sup>.

Before smart phones, people would have calendars on their fridges with prayer times. You'd have a general idea of what those timings were and you'd regularly scan these if you remembered to update your estimates. 

Once smart phones became ubiquitous, everyone had apps that would help them keep tabs on what these timings were. There are literally hundreds of apps out there that do this<sup>2</sup>. Personally, I use an app called [Pillars](https://www.thepillarsapp.com/) which, unlike the other apps, is completely ad-free, and is focused on absolutely no data-tracking whatsoever.

But, I spend most of my day in front of my laptop. And I've worked fairly hard to break my dependency on my smartphone (see [Addiction to my phone](https://www.aamirj.com/posts/9_addiction-to-my-phone)). I needed a solution for me to help me keep track of these times on my mac, so I built a simple little solution for myself.

[SalatTimesBar](https://heyitsaamir.github.io/SalatTimesBar/)

![](/posts/12_keeping-track-of-salat-times-on-your-mac!/salat-times-1.png)

It took me about a week to build on-and-off. But over 2 years to release it. 

When I was on my paternity leave, I got some time to build this out as a way to not only solve this problem, but also learn Swift UI. I was inspired by the simplicity of the [ItsyCal](https://www.mowglii.com/itsycal/) menubar app, which I use every day to track my calendar. It's such a simple elegant solution and I wanted to build just that.

The features are simple:
- for a given location, fetch the salat times (I used [AlAthan](https://aladhan.com/prayer-times-api), but honestly, I could have just built a calculation library based on <sup>1</sup>)
- display it in a simple way

Given that, the actual app logic was really easy to build. The hard parts were:
- Publishing: Apple does not make this easy. I can build apps for my computer, but I can't distribute them. I really wanted to build this solution for my personal macbook and my work one. And as a bonus, I wanted to give away this solution to all. The outcome of this was to register a developer account ($99/year, really, Apple?), and submit it for notarization before distribution so that all macs know that it's been verified by Apple.
- Figuring out how to get automatic updates working - Once distributed, I needed to make sure that further bug-fixes or features could be automatically installed for all users. I wanted to distribute this app via Github (honestly, I think I might be okay just going via the app store now), and if there were any severe errors, I wanted users to not have to re-download updates. There's a popular open source solution to do this (https://sparkle-project.org/) but it wasn't trivial to set up. Essentially, it relies on an RSS feed to compare semver versions, and download and replace the existing installation on a user's machine. The library handles lots of logic like how to check, how often to check, how to update etc. 

But now that it's all set up, I announced it in a few places and it's been really fun seeing the appreciation and love for it :). 

Also, now that I have an apple developer account for the year, I should think about building some iOS or other mac apps :)


---
1 - More details on how these are calculated [here](https://praytimes.org/calculation).
2 - Muslim Pro, Athan, Pillars are some of the popular apps out there.
