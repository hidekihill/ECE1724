# ECE1724 Team Sync & Project Proposal Planning

**Date:** October 31, 2026  
**Attendees:** Muhammad Ozair, Hideki Hill, Hira Irfan, Son Tung Le  
**Source:** Tactiq AI Meeting Transcript  

---

## 1. Meeting Overview & Summary

The team met to align on the core project vision, refine responsibilities for the ECE1724 project proposal, establish architectural decisions, and outline team task allocations.

### Key Takeaways

1. **Target Users & Motivation:**
   * Inspired by the student workflow and course workload management, but designed as an extendable project management tool suitable for engineering teams.
   * Core concept: Combine calendar scheduling, milestone tracking, and task management with a structured project board (objectives, decisions, checkpoints, open items).

2. **Architecture & Tech Stack:**
   * Decoupled architecture: React frontend (TypeScript + Tailwind CSS) with a Node.js/Express backend.
   * Database: PostgreSQL with Prisma ORM.
   * Storage: DigitalOcean Spaces (S3-compatible object storage) for meeting attachments and task files.

3. **Advanced Features Selection:**
   * **User Authentication:** Email/password session security with role-based access (Member, TA, Instructor).
   * **Real-Time Synchronization:** Socket.IO for live updates on task status, calendar modifications, and file attachments.
   * **Structured File Processing:** Server-side `.ics` calendar parsing to automatically seed project deadlines and meeting events.

4. **Task Allocation:**
   * **Hideki Hill:** Motivation/Objectives section (Proposal), Frontend Calendar UI, and `.ics` file parsing integration.
   * **Son Tung Le:** Architecture section with system diagrams (Proposal), User Authentication & Authorization.
   * **Hira Irfan:** Database Schema, API Contracts, and Express Backend setup.
   * **Muhammad Ozair:** Key Features & Proposal Draft setup, Real-Time Socket.IO Synchronization (live notifications/status updates), and Cloud File Attachments (DigitalOcean Spaces).

5. **Schedule & Next Steps:**
   * **Thursday (Nov 5):** Midway sync meeting (after 5:00 PM) to review individual proposal sections and initial UI mockups.
   * **Saturday (Nov 7):** Final review and team sign-off.
   * **Sunday (Nov 8):** Project Proposal submission.
   * **Presentation Plan:** All 4 team members will present their respective technical contributions.

---

## 2. Complete Raw Transcript Log

**Son Le:** Yeah. So, but we act and express. We kinda decouple it and as long as we have like a shared API contract to like, you know between the two, then we we should be golden.
**Hideki Hill:** Nice.
**Son Le:** So yeah, yeah.
**Hideki Hill:** Yeah.
**Muhammad Ozair:** Hey, guys. Sorry, can you guys hear me?
**Hideki Hill:** Yep, Yep, you're good.
**Son Le:** Yep. Perfect.
**Muhammad Ozair:** OK, I didn't see the notification until now so.
**Hideki Hill:** It's OK. It's OK. We were just chatting. Everything Everything good, Muhammad on your side. Everything good muham
**Muhammad Ozair:** Yeah, yeah, I'm still looking into, you know, some ideas. I'll probably publish something soon.
**Hideki Hill:** Yeah, yeah, that's fine.
**Muhammad Ozair:** Why some annoying transcript? Give me one SEC.
**Hideki Hill:** Yeah it's Yeah, it's OK, 'cause. I think we have like quite a lot of ideas and I don't.
**Muhammad Ozair:** Mm-hmm.
**Hideki Hill:** Maybe we can build on if you had anything particular like a specific feature you thought would be good, you could mention it here and we can 'cause we were mentioning what we wanna do here, essentially the main deliverable son was mentioning. You know assigning tasks You know, assigning tasks in a proposal and like you know, trying to get that started and and sorted and you know follow up schedule another meeting to solidify things before we submit.
**Muhammad Ozair:** Yeah, for sure. You should do that. We should have one more meeting and everything else. We can just keep it in the pings, right?
**Hideki Hill:** Pretty much, yeah.
**Son Le:** Yep.
**Hideki Hill:** So I don't know, does somebody want to share their or I guess we can all see their read me. But do we want to go through that?
**Son Le:** I can share it.
**Hideki Hill:** And yeah, somebody can share if if we want.
**Son Le:** Yeah, we share my screen. OK. OK. OK OK. Can everyone see the screen? And is the phone OK? Bigger. Sure.
**Hideki Hill:** Yes. I'm OK. Yeah, yeah, that's either. It's fine. OK. So first of all, has everybody had a chance to look through this and does everybody agree more or less on the core idea and the core features?
**Son Le:** Yeah.
**Hira Irfan:** I do. I just had the one question like who are our end users? Like, are we specifically doing it for like for the course project or are we like making a general project management or something like that?
**Hideki Hill:** Good question.
**Hira Irfan:** Because I think it will help us in motivation. So if we have like some specific users. It would be great but.
**Hideki Hill:** I I mean, I think it comes from a place of, yeah, definitely.
**Hira Irfan:** I I.
**Hideki Hill:** Like I think Sonya mentioned that it was kind of inspired just by like this course itself and you know being able to, you know assign tasks and sort things out.
**Hira Irfan:** Hmm.
**Son Le:** Yeah.
**Hideki Hill:** But I think it would be extendable to general project management. So I think it would be sort of definitely it's inspired in the motivation as students but. The general purpose could be beyond that, son. What do you think?
**Son Le:** Yeah, I I think that that's a good sum up because you know, like as we going through the the handout for the assignment we we we feel like it's a lot and we have like you know like this time range to capture everything. So I was like, oh, it'll be nice if we have, like, a calendar. And then, like, have a white board under. So we can keep track of things. So definitely like guide toward like what we have, but this can be applied like you know any anyone can use it.
**Hira Irfan:** Yeah.
**Son Le:** The students, you know, like software engineer or like, you know, like any anyone, yeah.
**Hira Irfan:** Makes sense?
**Hideki Hill:** OK. So I mean, yeah, that's actually a good point. Maybe we should mention in our motivation of the proposal, like something like that, just along the lines of like it was inspired, you know, making for students. But we're gonna try to kind of design it around, you know, any team work or activity like, I absolutely can see how this would translate to the professional world. It would probably translate perfectly fine so. Yeah. OK. So for So for key dates. Yeah. So actually do you wanna? Yeah. OK. Key dates or? Yes. OK. So do we wanna decide on the date we're gonna meet next to finalize the proposal, like November? I don't know if Thursday, Friday, Saturday works for you guys. Saturday's fine with me. If you guys are good for Saturday.
**Muhammad Ozair:** Yeah, I'm. I'm good with Saturday.
**Son Le:** Yeah, Thursday and. Thursday. Saturday is fine with me, yeah.
**Hira Irfan:** So so Saturday is like November 7th and it's due on November 8th.
**Hideki Hill:** Correct.
**Hira Irfan:** So do you think we would have enough time if we want to make any changes or sometime?
**Hideki Hill:** I mean, I would like to think so just based on like the work that we get done at the meeting here, if we can put that like. I mean, actually it's a good point if you, if we wanna work on the proposal now, that's fine. Like Son, if you like to work in the Google Doc, that's fine with me. Just to kinda draft it. And then I think if we do Saturday, the idea would be to finalize and submit it Saturday. Like totally final submission, you know, just have everything complete.
**Hira Irfan:** Mm-hmm.
**Hideki Hill:** But if But if we wanna But if we wanna have a midway meeting and then decide, you know, have a couple extra days to do something, we can do Thursday as well.
**Son Le:** So how about? Because I think we also have the team reasoning and the, you know, like the responsibility and stuff. So I I would say Thursday would be perfectly good for like you know, individual parts coming in and then during that meeting we will like go through like our individual parts and then see how we can fill in. On the team part and then, you know, by Saturday we can chat.
**Hideki Hill:** Yep.
**Son Le:** Online and then submit on Sunday.
**Hideki Hill:** Sure. Yeah. Perfect. Sounds good.
**Hira Irfan:** Yep. Sounds good to me as well.
**Hideki Hill:** I'm free in the evenings. On Thursday, I assume you guys are too.
**Son Le:** Moham Muhammad, are you going to be OK on Thursday or you have any?
**Muhammad Ozair:** Yeah, it should be good this this week. Well, last week Thursday was pretty bad for me, but I think next week should work. Yeah Yeah as long as it's
**Hideki Hill:** OK, cool.
**Muhammad Ozair:** Yeah, as long as it's after. I think after like, 5:00 or 6:00 PM. And yeah, I'm. I'm planning to submit a proposal draft in the GitHub, if that's OK.
**Hideki Hill:** Yeah, yeah, that's fine. Yeah yeah that's Yeah yeah that's fine
**Son Le:** Oh.
**Hideki Hill:** I mean as long as we I mean, as long as we work like collaboratively on it and kind of take pieces from each other and agree on stuff, that should be OK.
**Son Le:** Yeah. Yeah, I think any mean, yeah, sorry.
**Hideki Hill:** No, no, no, go ahead. I was just gonna move on. I was just gonna move on
**Son Le:** Yeah, I just like set up like the Google Doc. So we can collaborate on the shared stuff, but by all means, like you know, whichever is, uh, a comfortable for you, yeah. Yep.
**Hideki Hill:** And you guys can feel free to edit. I have a proposal dot MD just ready in the GitHub if you guys want to edit that like go ahead. I don't have a problem with that. It's just like a boilerplate of what we require. But I think you're right to have it in the doc, because we can count the words. I don't know if there's a word count on GitHub. I don't think so.
**Son Le:** Yeah, there is. Yeah, we have to come manually on GitHub, but I mean it's it's just a word count. But yeah, that's a good point.
**Hideki Hill:** OK, either way.
**Son Le:** Yeah.
**Hideki Hill:** Next, we want to look at. OK. So the tech stack, those I believe are all of the. Those are all the requirements, right? Like so, we have react and Expressway to choose one. We have probably a postdress. We're gonna use digital We're gonna use Digitalocean. We're going to use. Yeah probably authentication Yeah, probably authentication OK. So for at least two of the advanced features, I thought definitely user authentication is a perfect one. That makes total sense. And then real time functionality. T TI think that would be great. Like to have for example. Yeah, like you said, all these points here are really good. Another one could be yeah, just status updates. Yeah. So like if somebody adds a file or edits something, schedules a meeting, anything like those kind of live updates would be good, I thought. The file handling of like CSVS and calendar items was really good. I don't how difficult that will be in practice, but that would be a good one too. I don't I don't know what you guys I don't know what you guys think would be the best option. I don't know what you guys think would be the best option Definitely authentication I think.
**Hira Irfan:** I think we should for sure have the authentication one and then we can decide on the other two. I like the real time refresh as well. Like all the team gets updates about what's happening if somebody. Like Like changed stop or some somebody posted something else. Anything like that?
**Hideki Hill:** Yeah. For sure.
**Hira Irfan:** But but But, but I'm OK with any of the other one, but I think we should for sure have to authentication 1.
**Son Le:** Yeah. I think in term of work then I think structural prior processing would give us more leeway because the refresh, the refresh thing like is kinda like a sync sync asynchronous thing. So you know, synchron building with synchronous stuff are like sometime a headache.
**Hira Irfan:** Yeah.
**Son Le:** So I would say. Like in term of work, the five processing is easier, but the refetch I think would have more value when we you know demo or like in actual work or you know we can just add it later. But like definitely off would be like a A must but I.
**Hira Irfan:** Mm-hmm.
**Son Le:** I'm fine with either if, like you guys want to pick either or.
**Hideki Hill:** OK, I have not used socket before. I'm not really familiar with real time real time stuff. I think it would be really cool, absolutely. Yeah, maybe we'll see. I mean, we don't have to decide now if we have three we can like you said here we can pick later. So OK.
**Son Le:** Yeah, we we can just put it in the proposal, right. Because yeah, as you say, like the final product can diverge it a little bit or like more, so yeah.
**Hideki Hill:** Yeah, yeah, yeah.
**Hira Irfan:** Yeah.
**Son Le:** Yeah.
**Hideki Hill:** OK. So we have the core technical requirements of the advanced. 5 minutes. OK. Can I ask has anybody had like a full major AI interaction so far for this? That we can put in the AI session markdown document.
**Muhammad Ozair:** Not yet, but I can. I can look in doing that.
**Hideki Hill:** OK.
**Muhammad Ozair:** I think we all need to do it though. I think we all need to do it though We all need to.
**Hideki Hill:** Oh 'cause. It's like a team thing, right?
**Hira Irfan:** Yeah, we all need to put our parts, I think.
**Muhammad Ozair:** Yeah.
**Son Le:** Yeah, yeah.
**Muhammad Ozair:** Yeah, like.
**Hideki Hill:** OK. That's fine. I don't really think we need one before the proposal anyway.
**Son Le:** Yeah, so far. Hmm.
**Muhammad Ozair:** Is it part of the proposal
**Hideki Hill:** Mm-hmm.
**Muhammad Ozair:** Is it part of the proposal or no?
**Son Le:** Yeah, I think we have a section. Yeah, this one.
**Hira Irfan:** It it is.
**Muhammad Ozair:** OK.
**Son Le:** But yeah, so far like I don't. Yeah, I haven't used anything yet, but I think like once we get into the detail like having diagram and stuff, it'll be nice to have like these ideas translating to like the diagrams using AI because drawing things. It takes a while, but I mean just just an idea, but I I feel like we definitely gonna need help from from it. Like when like sucks.
**Hideki Hill:** Yeah, yeah, most likely. Umm. Sorry, I'm just looking at the at the project requirements again. OK. Maybe we can actually start like assigning tasks. That would probably be good 'cause we know, like a few solid things that we definitely need. So I'm personally comfortable with front end and database stuff and APIs, but not with any cloud like I said. But Mohammad you weren't here for that but But Mohammad, you weren't here for that. But so if you guys wanna take some of that, I'm I'm happy for that. I'd probably be willing to handle the calendar, but. Son since it was kind of your idea Son, since it was kind of your idea, I'm happy to let you take that if you'd like.
**Son Le:** Yeah, I I mean, I can either work on front end or back end. Personally back end would be more familiar to me, but I'm fine with both really. Yeah I But yeah, like this. Like you know, these area, I just put it as like you know like not not and not set in stone yet. So we can move things around as you guys see fit. You know, like having like someone to have their role here, yeah.
**Hideki Hill:** Yeah, sure, sure. So like for each of the core components like we can section them off in, you know some rough way and then kind of assign those.
**Son Le:** Yeah.
**Hideki Hill:** Does anybody like hear Muhammad? Do you guys have any preferences of what you guys are working on?
**Muhammad Ozair:** Umm. Yeah, you can go ahead.
**Hira Irfan:** Everything I can take the back end part. The cloud part basically.
**Hideki Hill:** OK. And anybody for authentication?
**Son Le:** I can do all, but yeah, as far as OK.
**Muhammad Ozair:** Work on the. Sure Sure. Wait. So there's the front end. Who's who's doing the front end Who's who's doing the front end?
**Hideki Hill:** I can do some of it for sure. 'cause like I'm happy to like share responsibility as well if we wanna kinda mix and match. But generally I'll I'm happy to take back front end.
**Muhammad Ozair:** OK.
**Hideki Hill:** OK. So we have front end. That. Authentication. Sorry son. Did you say you you're OK with authentication?
**Son Le:** Yeah.
**Hideki Hill:** OK. Muhammad orhira. Did you guys mean Hira? You said back end, but do you mean like database or cloud stuff?
**Hira Irfan:** Database in.
**Hideki Hill:** OK.
**Hira Irfan:** Yeah.
**Hideki Hill:** OK. Mohammad, are you good with cloud?
**Muhammad Ozair:** Cloud honestly, I'm not that. Oh no. Like what exactly do we have to do with the cloud?
**Son Le:** Yeah. So for cloud, I think we only need to handle like the attachment. So it's one of the requirement, you know like OK for example we add some, yeah.
**Muhammad Ozair:** Hosting it there.
**Son Le:** So, oh, so yeah, like, you know, like we have like some files that we have gotten saved to the cloud and the calendar's gonna, you know, save like fetch from it.
**Muhammad Ozair:** Which Which which cloud though? The real ocean. She wants us to use.
**Son Le:** I think either the ocean or AWS.
**Hideki Hill:** She'll cover Digitalocean in class.
**Muhammad Ozair:** OK. I'll probably. I'll probably do Digitalocean because I learned that in the other course, so I can do that then.
**Hira Irfan:** Sorry, will that not be included in the database or API part or are we further dividing it?
**Son Le:** Yeah.
**Hira Irfan:** Because Because I think. I can do the attachments in that part too, yeah?
**Hideki Hill:** Oh, I see what you're saying.
**Hira Irfan:** Yeah, yeah.
**Hideki Hill:** That's a good point. Well, I mean, depending on like, I honestly have no idea how much work it is like I'm not familiar with cloud at all, so. If it's a one person job to do the back end with cloud and APIs in the database like all that put together, sure Hira, you can do it. If it's kind of a bigger task, then we could split it between you guys. Or if I don't, if authentication's gonna take a lot of work. I I'm not sure the front end. So I guess part of the problem here is we're not 100% sure. On our on our advanced features. But I guess we can consider that we'll do all of them. And then if it's too much, we can drop one of them.
**Son Le:** Yeah. Yeah, like I, I would say I would say for the Advent feature, let's pull it off like in stone. So that is easier to have like a person doing back end security and supporting. For example, if Hira like having a lot of time on the DB stuff, then you know like someone can also do the Digitalocean or like the cloud stuff. And And but for like you know, either the refetch or the five processing can be split on the.
**Hira Irfan:** Mm-hmm.
**Son Le:** Front end people, so those can be flexible. What do you guys think?
**Hideki Hill:** Yeah, that makes sense. 'cause like I'd like to think that front end won't be too bad, but with the calendar and you know all the things we're talking about, I don't know how intensive it's gonna be, especially if we do choose to go. I think it makes sense, you know, like I'm happy to do file parsing, like looking into dropping calendars and mapping them like into the into the shared calendar that we're gonna develop. Since those are related so I can take those too.
**Son Le:** Hmm. OK. Then I I think actually the harder part of the front end would if we decide to do with the the refatch then would be the socket IO. So maybe Hideki if you're comfortable and and also like the calendar, I think there's a framework existing framework that we can reuse and I can guide you or like send you documentation. So the calendar actually is gonna be like. A. A more like friendly to pick up. I would say, but yeah, yeah, yeah.
**Hideki Hill:** OK, cool. Yeah, that'd be great.
**Son Le:** And then if you want to do anymore like 5 processing and like yeah we can split or yeah you can take that up too.
**Hideki Hill:** OK.
**Son Le:** Yeah.
**Hideki Hill:** So seeing in socket IO OK and. So. So you're gonna do authentication. Trial processing. Or you're gonna do back end. Umm. And cloud. AP is, and you're gonna do. OK. So just send what I have now. Does this make sense to everybody? I'm still not 100% sure if we have Mohamed's tasks down.
**Muhammad Ozair:** I don't see it.
**Hideki Hill:** No, no, I know. I I didn't send it.
**Muhammad Ozair:** Is that in the in the chat?
**Hideki Hill:** I just mean I I haven't. Yeah, I I sent the the list in the chat but not not your tasks. 'Cause, I'm just not sure what what else we're gonna have there or or Mohammed. I could put you. You could be on like on the live refresh, since that's gonna be a bit of a bigger task.
**Muhammad Ozair:** Will I refresh Will I refresh?
**Hideki Hill:** Yeah, like using socket IO notifications pop-ups, that kind of thing.
**Muhammad Ozair:** Yeah, like the real time functionality.
**Hideki Hill:** Yeah.
**Son Le:** Yep.
**Muhammad Ozair:** Isn't that like more front end?
**Hideki Hill:** It is, but I mean like do you have a strong preference of front or back end?
**Muhammad Ozair:** No, I don't really care. I'm with both.
**Hideki Hill:** And here I do think you're ready to. Yep. OK.
**Muhammad Ozair:** I can do that. I'm fine with live notifications and and like live status updates, you know.
**Hideki Hill:** OK. Let me just change that to you for now and again, of course, like none of this is gonna be sent in so we can revisit and decide. See if people are OK with their workload.
**Muhammad Ozair:** That's a that's an advanced feature, right?
**Hideki Hill:** Correct.
**Hira Irfan:** Yeah.
**Son Le:** Yep Yep.
**Hideki Hill:** Is everybody generally OK with that? Any concerns here? You're good with all of that stuff and. Is that Is that good?
**Hira Irfan:** I'm good with my part.
**Hideki Hill:** OK.
**Son Le:** Yep, sounds good to me. And yeah, if you guys need any help then like you know framework and help. You You.
**Hideki Hill:** OK. Nice. So for the proposal. Son, do you want to go to the proposal? Either the document that you have or the. Or the Or the markdown document either way.
**Son Le:** This of course let me.
**Hideki Hill:** Just 'cause I Just 'cause I wanna know which like what are structure is and what we have to fill in.
**Son Le:** Yes, let me pull that up quickly. Oh, maybe actually. Let's use. Because this. Can everybody see it?
**Hideki Hill:** Yep. Yeah, yeah, you're good.
**Son Le:** OK. Umm so yeah, like I think like me and her are actually like working on the cloud. And then like we had a meeting and we I think with in that course we split it pretty nicely and that one of the team member doing motivation and objective another one. Doing architecture.
**Hira Irfan:** Yeah.
**Son Le:** The third one doing key feature and the final person doing. Project Project plan. What do you guys think that kinda works like?
**Hideki Hill:** Yeah Yeah, yeah, yeah, that's I. Yeah yeah yeah I think that's a good way to do it 'cause it's really clearly defined and they should all be about equal. So and we should all be on the same page roughly of what our goal is here. I think that's a good way to do it 'cause it's really clearly defined and they should all be about So, you know, stick me on anything. I'm I'm good.
**Son Le:** I I think I will be picking up architecture with diagram and stuff because you know I I can. With this section I can help you guide you like with like the other part like later if you can help with anything and you know I I can try to make it clear. So with all the object yeah all the features and stuff.
**Hideki Hill:** Yeah. Yeah, please. That sounds good. Yep.
**Son Le:** So OK.
**Hideki Hill:** I I'd be happy to go on motivation if you guys want like I think I can, you know, hopefully try to explain kind of our idea and you know how we can where we're coming from but also where we would like for it to be like kind of a. Vision and motivation for what? What we're looking at.
**Hira Irfan:** I'm I'm OK with Annie.
**Hideki Hill:** And. Good. Sorry, Key features is that with one of them. Like with motivation or architecture. I mean key features is kind of done right 'cause we did it in the readme.
**Son Le:** Yeah, well.
**Hira Irfan:** Yeah.
**Son Le:** Let me check the. The project guideline. So how about like if you guys think key feature we kinda cover like some of it already then like maybe had something like add on to it, you know like the AI part or like any any other thing to speed up the proposal or?
**Hideki Hill:** Sorry, what do you mean?
**Son Le:** So you know, like you, you mentioned like key feature, we kinda like discuss over the meeting already. So maybe you know for the person holding key feature like we can ask them to help with you know the assess exploration or like any anything that we can fill in.
**Hideki Hill:** Oh, yeah, yeah, yeah.
**Son Le:** More, yeah.
**Hideki Hill:** Like they can take kind of two parts basically. Like they can take kind Like they can take kind of two parts bas
**Son Le:** Yeah.
**Hideki Hill:** Like summarize, the yeah, go ahead.
**Hira Irfan:** But but. Like for AI assisted exploration, I think all of us would need to put something in there.
**Son Le:** Yeah, so I think. I think maybe like just putting like a framework like somewhat so you know like the main point. So like other so like just think of you know like a a skeleton, right? So then others can you know just fill in as we are done kind of speed up.
**Hira Irfan:** Yeah, yeah.
**Son Le:** The proposal, yeah.
**Hira Irfan:** That that makes sense.
**Son Le:** Yeah.
**Hira Irfan:** I I can.
**Son Le:** Or or. Yeah, sorry, go ahead.
**Hira Irfan:** Sorry, sorry, go ahead.
**Son Le:** Yeah. And for the team responsibility as well, because we kinda nice that we divide like who doing what so like maybe. Yeah. So, any, anything, anything, yeah.
**Hideki Hill:** OK, cool. I think you would actually also make sense here to have Hira looking at the architecture section as well with you, son. Maybe just a little bit because she's working on the back end and that's a lot of pieces like moving together.
**Hira Irfan:** Yeah, I was thinking the same.
**Hideki Hill:** So I don't. Maybe you guys can work on that together or somehow that might work depending on what you guys think.
**Son Le:** Yeah.
**Hideki Hill:** So I don't maybe you guys can work on that together
**Son Le:** Yep.
**Hira Irfan:** Like I can write up the data based design and the attachments so. When you're from the making the diagram or something, you can take a look at that too.
**Son Le:** Oh yeah, then that, that, that would be perfect. Yeah, because, you know, like the we need the database and also the API contract.
**Hira Irfan:** API API. Yeah, yeah.
**Son Le:** Yeah, yeah, yeah, I agree.
**Hideki Hill:** OK, great. So let's do it like this. I think this would work. I can work on kind of sketching out the motivation and objectives and you guys can review it if you have any comments, you can let me know. Architecture I think. Yeah, son and Hira. That's a pretty big part of this. So I think you guys can. That would be good. Like we said, key features we kind of I think 4-5 and six, I think a good way would be to do so. Key features Muhammad could do that. Just kind of summarize what we've said and what we have in the README and then sketch out the the skeleton of what we want in our project plan and the AI. Section Section. So Mohamed, if you could like get started on kind of seeing how those are going to go. Section so Mohamed And then all of us can help fill in, fill in the blanks.
**Muhammad Ozair:** I'm submitting the proposal draft. I have my own branch set up now. I'll probably submit I'll probably submit that soon and yeah, so you guys can fill, fill in, you know, whatever needs to be edited in there. So I'm I'm just getting it started right now and then for the AI session as well, I'll be submit that soon.
**Hideki Hill:** Sure, sure. Well, I mean the AI session document itself doesn't really need to be submitted now I think. Am I wrong about that? That's at the end, right?
**Muhammad Ozair:** Is that part of the proposal or it might be then, yeah.
**Hideki Hill:** The so the I think the document itself AI session MD two to four representative AI interactions. I think that's throughout the course of, like the life cycle of the project. But But the section like question 6 or Section 6 here, that would be I guess AI like what you're talking about kind of describing how we're gonna use it, our process and that kind of thing. But if you have it in your proposal. Like draft Like draft, then we can we can use that here and then we can reconvene Thursday and see what we all think. Think.
**Son Le:** Yeah, I think in the proposal. So I will just open it up quickly. So I think in the proposal we also need that. AI AI assist stuff I think.
**Hideki Hill:** Yeah, definitely.
**Son Le:** OK, OK.
**Hideki Hill:** I just mean, you know, like there's a there's an AI session document itself that has to go in at the end.
**Son Le:** Got it. Oh. Oh. Gotcha. Gotcha. Yeah, yeah, yeah.
**Hideki Hill:** Totally separate. Yeah. Sorry. That's I wasn't being clear. But that's what I mean. You'right that we definitely need this in in the proposal.
**Son Le:** Oh. OK.
**Hideki Hill:** Yeah. So I think that should be good for a proposal. I I don't know if I don't know if you guys are seeing any big errors. Or Or G Or gaps of what I'm saying. It's kind of tricky 'cause. We haven't really started working on it right? So we don't really know how things are gonna go, but we'll see.
**Hira Irfan:** Mm-hmm.
**Son Le:** Yeah. Well, we have this chat so we can, you know like as we go we can just catch up with the other progress and everything. Uh.
**Hideki Hill:** Yeah, yeah. You know what else we'll do? Since I'm working on the front end, I will kind of do a sketch. Like literally a drawing of of the idea of like what I think we're describing here. And if you guys have comments, then I can switch it up. So I'll try to get that in this week as well, just before we finalize things.
**Son Le:** That, yeah, that would be perfect. Yeah. Yeah. Thanks.
**Hideki Hill:** Hmm.
**Son Le:** Thanks a lot yeah Thanks a lot yeah I think Thanks a lot. Yeah, I think it would fit well with the objectives as well. You know, because like kinda like a a sketch of what, what the product, the final products not look like.
**Hideki Hill:** Right, right, exactly.
**Hira Irfan:** Yeah.
**Hideki Hill:** OK, nice. Any other comments concerns. Probably not.
**Hira Irfan:** I'm good.
**Hideki Hill:** OK.
**Son Le:** Yeah, same here.
**Hideki Hill:** OK, cool. Well, we'll we'll talk closer to Thursday and decide what time works best for everybody, probably in the evening sometime similar to now and. Yeah, see how things are going. So we'll submit that. By the way, for the presentation, do you guys have a preference of whether all of us talk 'cause? I know we don't all have to, but. I'm I don't I'm I don't know if anybody's super stage stage shy and doesn't wanna talk. OK.
**Hira Irfan:** I I think. I think preferably we should all discuss and we should all talk because I I have seen the presentations where one person is talking and the team is just standing behind.
**Hideki Hill:** A little unprofessional, right?
**Hira Irfan:** It looks like awkward. I don't. Yeah, yeah, yeah, I'm pretty.
**Muhammad Ozair:** Yeah, I'm fine with talking.
**Hira Irfan:** I'm fine I'm fine with talking too, yeah.
**Muhammad Ozair:** I think we should all talk yeah I think we should all talk, yeah.
**Hideki Hill:** OK, agreed. And especially since we're dividing the workload so clearly like we all know exactly what we're doing. So we can talk to our own contributions.
**Hira Irfan:** Yeah.
**Son Le:** Yep, Yep, exactly. Yes.
**Hideki Hill:** OK, word that's good. OK. So yeah, Muhammad, once you finish up the the proposal, just send that pull request. I'll I'll accept it and then. And then we'll And then we'll, we'll finalize the proposal. And then meet Thursday probably will be finished then and then And then meet Thurs And then meet Thursday And then meet Thursday probably will be finished, then and then we'll be good. Good to start. All good All good.
**Son Le:** Sounds good to me Sounds good to me.
**Muhammad Ozair:** Yeah, I'll probably submit it soon, all right.
**Hideki Hill:** Yeah, no rush. No rush. It's OK. OK guys. Thank you so much.
**Hira Irfan:** Thank you so much.
**Son Le:** Thank you all. And Hira, good luck with that assignment. OK.
**Hideki Hill:** OK.
**Hira Irfan:** Yeah. Thank you.
**Hideki Hill:** Please.
**Son Le:** You got this, yeah.
**Hideki Hill:** OK. Good night. Bye bye.
**Muhammad Ozair:** Assignment 3.
**Hira Irfan:** Yes, I'm 3.
**Son Le:** Yeah.
**Muhammad Ozair:** Assignment 30, OK. All right bye