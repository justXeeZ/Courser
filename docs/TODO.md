## Goals
1. [x] Finish the ongoing auddit and final polish
2. [x] Export/import courses containing uploaded files as a `.zip`
3. [ ] Let the user be able to edit notes, and allow note blocks to render LaTeX
4. [ ] Prepare GDrive folders for the premade courses
5. [ ] Implement optional login for sync (Google Oauth for progress sync & user's google drive for their files hosting)
7. [ ] Migrate app's hosting to cloudflare pages for production
8. [ ] Rebrand away from "Courser" & get a new logo
9. [ ] Get a domain
10. [ ] `Scheduler` _New Feature_
11. [ ] `Stacks` _New Feature_
12. [ ] Add Arabic translation, with English being the default language

## PM notes

_[I] Issue . [B] Bug . [A] Add  . [C] Change . [R] Remove . [Q] Question to agent_

- [C] make supplement nodes bg on hover darker to match the bg change from ligther to darker in chapters and sublessons nodes
- [I] in assessments, when a filter (e.g. unsolved) is applied and doesn't have any entries, the container should display the empty dashed container with the text "No [unsolved] questions" similar to the container of "No materials attached to this supplement yet." (use a shared component for empty containers, are you doing that already?)
- [I] the mouse indicator doesn't change to pointer when hovering over links in custom fields in supplement drawers
- [C] in supplements custom fields in supplement drawers, the link custom field title shouldn't get underlined when hovering over the field, only the link
- [Q] make link underlines on hover dotted instead of straight underlines globally (in supplement custom fields links, in materials external sources and all other links), so how should idle links appear? this change adds personality to the app, but does it improve UX?  
- [I] there's a wierd one-button-width gab between moveup and movedown buttons in edit mode
- [I] the tab button doesn't navigate in the correct order in added material edit container and added custom fields edit container (how the container fields are displayed SHOULD NOT change in both desktop and mobile views)
- [A] from now on, test changes against tablet view wdiths as well (you are doing that already aren't you?)
- [B] when making edits to course, and clicking the back button, then clicking "Discard Edits" from the modal, the "404 -- Page Not Found, Back to All Courses" container shows instead of just returning to the course, and an extra "Courser/" is injected to the link. same bug behaviour happens when clicking "Save and Leave" button plus it doesn't even save
- [I] the expandable tool bar in course view in mobile view has quite large gabs between the tool's buttons, which results in the tool bar expanding into a new line
- [I] the buttons in confirm leave from course edit modal can fit in one line in mobile view, they still span 2 lines, fix that with keeping the desktop view untouched
- [C] change the LLM prompt in data formats page to order the AI to put the generated JSON course in a JSON file instead of dumping it in the chat
- [C] make the JSON and code blocks in data formats page (and globally) color coded like in text editors (this is just a semantic UI change)
- [C] in course cards in course catalogue page, the delete button gits a bg on hover, which doesn't match its sibling edit and book mark buttons, keeping the change of the icon's color is enough. this raises a question, the current behaviour of this specific delete button is because it's a shared component, and this is its behaviour across all instances including in course edit mode right? why the edit and bookmarks buttons don't have that bg change on hover as well? aren't they shared components?? what's better for code quality and hygeine, should these 3 buttons be shared components or copied jsx because they are slightly different from their siblings in course edit mode??
- [A] add a category of "Playlist" in materials categories and give it the current red fill of the category "Course", choose another color for course, and switch between the colors of "Video" and "Audio" categories. make sure these changes reflect in all instances where these categories appear
- [A] add custom scroll bars globally in our app, to overwrite the browser's scroll bar which might break our proprietary design cohesion
- [C] assessment modal window should have a fixed height instead of an elastic height that changes according to the modal's amount of content, the modal height change when navigating between questions can be distracting 

* [C] Improve some modal windows (e.g. material view video player controls, audio visualiser and controls in material view audio player, misleading text about disabling hints checking answers "until" submision in exam assessment modal window)
* [A] pptx and docx and other important formats do not play natively in the material viewer, we need to add support for them
* [I] a lot of PDFs don't load in the native viewer
* [I][Q] Quick flicker when hovering over "Data Formats" link (are there hover triggers fighting over this link?)
* [I] arrow design mismatch between "All Courses", "Data Formats" and "All Courses" from data formats page
* [C] "Course" category in material categories have a good orange color in darkmode, but it's light mode orange is more of red and competes with "Playlist" red
* [I] very small gaps between collapsable tool bar buttons in mobile view compared to the gap between the bookmark button and collapse/uncollapse button, the gaps should be unified, the gap between bookmark and collapse buttons is the superior
* [C] the "include uploaded material" checkbox should be removed when there are no uploaded materials

* [C] Improve assessment builder UI/UX for both desktop & mobile, and use shared components if needed.
* [I] Fix inconsistencies between modals (squaric icon in export/import course, no icon in progress export/restore, Circular icon in warning and danger modals)
* [I][Q] buttons that just open a modal and doesn't take you to another place shouldn't have a pointer on hover, why does the "Backup & restore progress" button in the homepage has a pointer on hover although it opens a modal? is this an inconsistency?
* [Q] do "Add file" "Browse File" "Add Material" "Choose file", "Remove file" "Clear" buttons use share reusable shared components? does it make sense that they should? is it an inconsistency in naming "Remove file" and "Clear" in some modals although they do the same thing which is removing the uploaded file?
* [I] edit chapter material container is so packed in mobile view, many fields don't have enough space to display their content, reorganize the container's elements and don't exceed 4 lines per container (preferably 3)
* [A][I] clean up dashed containers. Add a dashed variant to Button (or a DashedButton) with a tone prop for the amber, peach and teal accents, Make the dropzone and the interactive panel use .dashed-box, Add a short "Dashed containers" entry to DESIGN.md naming the three kinds: empty-state, dropzone, and dashed action button.
* [I] Places that don't use the shared pieces: 1.Upload dropzone (MaterialUploadPanel.tsx): writes border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)] by hand, and only at some breakpoints. It does not use .dashed-box. It is also the only one with a drag state (--border-focus, --surface-hover). 2.MaterialInteractivePanel: its summary bar uses border border-dashed written by hand. 3.AssessmentSettingsBar: a small dashed note, also by hand, with --border-subtle instead of --border-strong. 4.ProgressBackupDialog and ImportCourseDialog: the "Loaded: file" bars use .dashed-box directly. They are not empty, so they don't use EmptyState. 5.Dashed "Add Sub-Lesson" and "Add Supplement" buttons (ChapterEditorCard, LessonEditorCard, SupplementEditorCard): .dashed-box plus copy-pasted tag-coloured classes. There is no shared dashed button, and Button has no dashed variant.
* [C] Remove the unnecessary "About" section in nodes drawers in notes tab, where it contains the summary of the parent node
* [I][Q] Inconsistency between RECOMMENDED PREREQUISITES buttons in node's drawers and Prerequisites togglables in course edit, where the Id pill in the buttons is Ch1.L1 and in the togglables it is Ch1/L1, which is an inconsistency, pick our global convention "Ch1/L1" (or is the dot prettier than the slash? anyway, we should choose one to apply globally accross the app!)
* [Q] there is some raw HTML displaying in the tables in data formats page, is this intentional? (the "Unique ID in "<prefix>-": "<prefix>-s<order>-<slug>" (spine), "<prefix>-s<p>-s<c>-<slug>" (spine child), "<prefix>-ch<c>-s<n>-<slug>" (chapter), or "<prefix>-ch<c>-l<l>-s<n>-<slug>" (lesson)." in "id" rules and notes) if so, it should be colored as per our syntax highlighting for code convention, if not, fix the issue
* [Q] do we have a standard for when the title of a container is inside the container (like in the "table of content" and "recommended prerequistes") or outside the container (like in most node's drawers containers)?? 
* [Q][A] should we add a grid of dots as the background of the svg tree container which suggest it's a movable canvas? it will look pretty but does it improve UI/UX or will it feel crowded? (in both light and dark modes) 
* [I] THE BUTTONS IN UNSAVED CHANGES MODAL ARE STILL NOT A ONE LINE IN MOBILE VIEW, REMOVE THE SAVE ICON IN MOBILE VIEW ONLY SO THAT THIS BITCH CAN FIT
* [A][Q] add a "Quick start" page that has a break down of the available features and how to use them, with screen shots and formatted in a way that fits the other pages we have (should we add a convention for pages that are content only? we will add an "About us", "Changelog" and some other pages but that's for later, don't cover these now)
* [C] the table of content in data formats page takes literally third of the screen yet it's only visible in the first scrollable section only, figure out something else.
* [A] clicking the elapsed time in audio or video players should switch from elapsed time to time left
* [I] the dot in the seek bar doesn't match the dot in the speaker volume bar in audio/ video players
* [Q] I feel like the current video/ Audio players UI doesn't match the overall design and vibe of the rest of the app, how accurate is that? and what's the alternative?
* [I][C] the maximize button in the video player controls only maximizes the native viewer container, which is exactly what the maximize button at the top of the native viewer does. instead, the maximize button in the video play should maximize the video itself to full screen, not the player all together, and change its icon to 4 corners arrow to distinct it from the 2 corner arrow maximize button at the top of the native viewer
* [I][C][Q] our native files viewer has lots of issues, and it isn't able to play lots of data types we should natively play, we need an overhaul plan to that feature, let's walk through one in a separate batch. ignore the batches 1.a and 4.a since we are remaking the featured play

## better PM notes

_[I] Issue . [B] Bug . [A] Add  . [C] Change . [R] Remove . [Q] Question to agent_
_Batches are recompiled and refined from the above PM notes, they are grouped by relevancy and are numbered by [num].[a-z], where we increment the letter for each new wave as earlier batches are completed, batches are estimated and given a recommended model that is chosen from the latest models available in Google Antigravity._

~~### Batch 1 — Course Edit Exit & Save Bug *(Model: Neon Orchestrator — Medium)*~~
~~- [B] Fix two bugs when exiting Course Edit mode via the Back button confirmation modal: clicking **"Discard Edits"** shows the `"404 -- Page Not Found, Back to All Courses"` screen and injects a duplicate `Courser/` segment into the URL instead of returning to the course; clicking **"Save and Leave"** triggers the same duplicate `Courser/` 404 screen and fails to save the pending edits. Both actions should behave as labeled and return cleanly to the active course.~~

~~### Batch 2 — Material Categories & Color Remapping *(Model: Hydrogen — High)*~~
~~- [A][C] Add a `"Playlist"` category to material categories and remap category colors globally wherever they are defined or rendered: give `"Playlist"` the red fill currently used by `"Course"`, assign a new cohesive color to `"Course"`, and swap the colors of `"Video"` and `"Audio"`.~~

~~### Batch 3 — Hover States & Global Link Styling *(Model: Hydrogen — Medium)*~~
~~- [C] Darken the hover background of **supplement nodes** so their light-to-dark hover transition matches **chapter** and **sublesson** nodes.~~
~~- [I] Show a pointer cursor when hovering over links inside custom fields in **supplement drawers**.~~
~~- [I] In **supplement drawers**, hovering over a link custom field should underline only the link itself, not the field's title/label.~~
~~- [Q][C] We want links globally (supplement custom field links, material external sources, and all other links) to use a **dotted underline on hover** instead of a solid underline. Before applying this, answer: (1) how should idle (non-hovered) links appear to pair well with it, and (2) while this adds personality, does it improve or hurt UX?~~

~~### Batch 4 — Edit Mode Layout, Tab Order & Responsive Polish *(Model: Hydrogen — High)*~~
~~- [I] In **course edit mode in mobile views** reduce the excessive gaps between between the **Move Up** and **Move Down** buttons in.~~
~~- [I][Q] In **course view on mobile views**, reduce the excessive gaps between buttons in the expandable toolbar so it stays on one line instead of wrapping onto a second line. and investigate the reason behind this wide gaps between buttons specifically in mobile view issue.~~
~~- [I] Fix the `Tab` key navigation order inside the **added material edit container** and **added custom fields edit container** so focus moves logically through fields, **without changing how fields are visually displayed** in either desktop or mobile views.~~
~~- [I] In the **Confirm Leave** modal (from course edit mode), fit the action buttons onto **one line on mobile** (gracefully without force) while keeping the **desktop layout untouched**.~~
~~- [A][Q] Are you already testing UI changes against **tablet viewport widths**? Going forward, include tablet widths in your responsive checks alongside desktop and mobile.~~

~~### Batch 5 — Shared Component Consistency Audit *(Model: Hydrogen — High)*~~
~~- [C] Give the **assessment modal** a consistent fixed height (with internal scrolling when content overflows) instead of dynamically resizing to fit each question, preventing distracting height jumps when navigating between questions.~~
~~- [I][Q] In **Assessments**, when an active filter (e.g., `unsolved`) returns no entries, display the dashed empty-state container with `"No [filter] questions"` (matching the `"No materials attached to this supplement yet."` container). Are you already using a shared empty-state component for these? If not, use one.~~
~~- [C][Q] On **course cards in the Course Catalogue page**, remove the hover background from the **Delete** button so it matches its sibling **Edit** and **Bookmark** buttons (changing only the icon color on hover to red -as it currently does- is enough). Answer first: (1) does the Delete button have this hover background because it is a shared component also used in Course Edit mode, (2) if so, why don't the Edit and Bookmark buttons share that behavior, aren't they shared components? and (3) for code quality and hygiene, should these three buttons be shared components or kept separate where they differ from Course Edit mode?~~

~~### Batch 6 — Data Formats & Global Visual Polish *(Model: Hydrogen — Medium)*~~
~~- [C] Update the **LLM prompt on the Data Formats page** to instruct the AI to output the generated course JSON as a `.json` file rather than dumping it directly in the chat.~~
~~- [A] Add editor-style color-coded syntax highlighting to JSON and code blocks on the **Data Formats page** and **globally** (semantic UI enhancement only, consistent with the app's theme).~~
~~- [A] Add custom **global scrollbars** across major browsers to replace default browser scrollbars and maintain design cohesion.~~

~~### Batch 1.a — Material Viewer Playback & PDF Loading Bugs *(Model: Hydrogen — High)*~~ *(Superseded by Batch 8.b)*
~~- [B] Fix playback failures in the material viewer for `.m4a` and other common audio formats, as well as audio-only `.mp4` files that currently fail to play.~~
~~- [B] Investigate and fix why many PDFs fail to load inside the in-app material viewer (that currently uses the browser's native pdf viewer) even though the exact same PDF files open normally when viewed directly in the browser's native PDF viewer.~~

~~### Batch 2.a — Material Viewer Player UI Cohesion *(Model: Hydrogen — High)*~~
~~- [C][A] Redesign the **material viewer video and audio players** for visual and functional cohesion:~~
  ~~1. **Video player:** Unify the currently fragmented controls (in-player controls, external speed controls, and scattered keyboard shortcut tooltips) into one clean, cohesive control layout that matches the app's design principles.~~
  ~~2. **Audio player:** Polish and unify the audio playback controls so they feel integrated and consistent with the rest of the viewer UI, and add an Audio visualizer.~~

~~### Batch 3.a — UI Polish, Layout & Conditional Controls *(Model: Hydrogen — Medium)*~~
~~- [I][Q] Fix the quick visual flicker when hovering over the **"Data Formats"** link. Answer briefly: are multiple hover triggers or styles competing on this link?~~
~~- [I] Unify the arrow icon design across the **"All Courses"** link, the **"Data Formats"** link, and the **"All Courses"** back link on the Data Formats page so they match consistently.~~
~~- [C] Adjust the **light-mode** color of the `"Course"` material category to a clearer orange so it no longer looks reddish or competes visually with `"Playlist"` red (keep its current dark-mode orange untouched).~~
~~- [I] In **mobile view**, unify the spacing between buttons inside the collapsible toolbar—currently the gaps between tool buttons are too tight compared to the gap between the bookmark button and the collapse/expand button. Match all toolbar button gaps to that wider bookmark-to-collapse spacing.~~
~~- [C] Hide or omit the **"Include uploaded material"** checkbox whenever there are no uploaded materials available.~~
~~- [I][Q] buttons text in "Unsaved changes~~
~~" modal in mobile view is small compared to other modals button text in mobile view. this behaviour shouldn't happen because these buttons should be a shared reusable component, investigate the truthness of this assumption. is there a specific change concerning this specific modal?~~
~~- [C] Fix the misleading text in the **exam assessment modal** regarding disabling hints and checking answers "until" submission so it accurately reflects the actual exam behavior.~~
~~- [C] Refine the **Upload** state layout of the added material edit container for both desktop and mobile views:~~
  ~~1. **Desktop view:** Move the `"Expected for [category]: ..."` file-format tip inside the `"Drag & drop a file here, or choose from your computer"` container—use your design experience to place it somewhere natural that doesn't feel out of place.~~
  ~~2. **Mobile view:** Figure out a cleaner alternative layout for the bottom section of the added material edit container so the controls and file-format tip feel balanced and cohesive.~~

~~### Batch 4.a — Extensible Document Format Support *(Model: Neon Orchestrator — Medium)*~~ *(Superseded by Batch 8.b)*
~~- [A][Q] Add in-app viewing support for `.pptx`, `.docx`, and other common document formats through a general, extensible viewer architecture rather than brittle one-off special cases. **Plan first before coding:** since browsers do not render Office formats natively and this app is strictly local-first/offline, propose the cleanest extensible architecture (including bundle-size trade-offs and graceful fallbacks for unsupported formats) and wait for approval.~~

~~### Batch 1.b — Dashed Containers Standardization *(Model: Hydrogen — High)*~~
~~- [A][I] Standardize dashed containers across the app and document the pattern:~~
  ~~1. Add a dashed variant to `Button` (or introduce a shared `DashedButton`) with a `tone` prop supporting the amber, peach, and teal accents.~~
  ~~2. Refactor non-conforming dashed containers to use shared primitives (`.dashed-box` / the new dashed button) consistently:~~
     ~~- **Upload dropzone (`MaterialUploadPanel.tsx`):** currently writes `border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)]` manually at only some breakpoints instead of using `.dashed-box`, and is the only one defining a drag state (`--border-focus`, `--surface-hover`).~~
     ~~- **`MaterialInteractivePanel`:** its summary bar writes `border border-dashed` manually instead of using `.dashed-box`.~~
     ~~- **`AssessmentSettingsBar`:** renders a small dashed note manually with `--border-subtle` instead of `--border-strong`.~~
     ~~- **`ProgressBackupDialog` & `ImportCourseDialog`:** their `"Loaded: file"` bars use `.dashed-box` directly (not `EmptyState`, since they are populated)—verify they align cleanly with the standardized pattern.~~
     ~~- **Dashed `"Add Sub-Lesson"` and `"Add Supplement"` buttons (`ChapterEditorCard`, `LessonEditorCard`, `SupplementEditorCard`):** replace `.dashed-box` + copy-pasted tag-colored classes with the new shared dashed button.~~
  ~~3. Add a concise **"Dashed containers"** entry to `DESIGN.md` defining the three canonical types: **empty-state**, **dropzone**, and **dashed action button**.~~

~~### Batch 2.b — Modal, Button & Mobile Edit Layout Consistency *(Model: Hydrogen — High)*~~
~~- [I] Fix header icon inconsistencies across modals (e.g., square icon in Export/Import Course, no icon in Progress Export/Restore, and circular icons in Warning/Danger modals) so modal headers follow a unified visual convention, investigate all other modals as well.~~
~~- [I][Q] Buttons that only open a modal rather than navigating elsewhere should not show a pointer cursor on hover (this is the expected behavior, right?). Investigate why the **"Backup & restore progress"** button on the homepage shows a pointer cursor, and confirm whether this is an inconsistency or an intentional choice that was taken earlier.~~
~~- [Q] Audit file-action buttons (`"Add file"`, `"Browse File"`, `"Add Material"`, `"Choose file"`, `"Remove file"`, `"Clear"`): (1) do they currently use shared reusable components, (2) should they, and (3) is using `"Remove file"` in some modals and `"Clear"` in others for the same file-removal action an inconsistency that should be unified?~~
~~- [I] In the **Unsaved Changes** modal on **mobile view**, the action buttons still wrap onto two lines instead of fitting on one. Hide/remove the **Save** icon on mobile view only so the buttons fit cleanly on a single line. the button should display the icon and say "Save & Leave" on **desktop view**.~~
~~- [I][Q] In **mobile view**, the **edit chapter material container** is overcrowded and leaves too little room for field values to display properly. Reorganize its layout so every field has adequate space while keeping each container to **at most 4 lines (preferably 3)**. grill user for this change.~~

### Batch 3.b — Node Drawers, Tree Canvas & Design Conventions *(Model: Hydrogen — Medium)*
- [R] Remove the redundant **"About"** section from the **Notes** tab in node drawers (which currently repeats the parent node's summary).
- [I][Q] Resolve the ID pill formatting inconsistency between **Recommended Prerequisites** buttons in node drawers (`Ch1.L1`) and **Prerequisites** toggles in Course Edit (`Ch1/L1`). Standardize on one format globally across the app (defaulting to `Ch1/L1`, weigh in first on whether the dot format `Ch1.L1` is cleaner). answer the question, then grill the user
- [Q] Clarify or establish a design standard for container title placement: when should a title sit **inside** the container (e.g., `"Table of Contents"`, `"Recommended Prerequisites"`) versus **outside** above the container (as in most node drawer sections)?
- [Q][A] Evaluate adding a subtle **dot-grid background** to the SVG tree container to visually signal a pannable/movable canvas. Before implementing, assess whether it improves UX or feels visually crowded in both light and dark modes.

~~### Batch 4.b — Data Formats Page Fixes & Layout *(Model: Hydrogen — Medium)*~~
~~- [I][Q] Investigate raw angle-bracket/HTML-like text appearing in tables on the **Data Formats** page (specifically in the `"id"` rules/notes showing `<prefix>-s<order>-<slug>`, `<prefix>-s<p>-s<c>-<slug>`, `<prefix>-ch<c>-s<n>-<slug>`, and `<prefix>-ch<c>-l<l>-s<n>-<slug>`). Is this intentional placeholder syntax or a rendering bug? If intentional, style it using our code syntax-highlighting convention; otherwise, fix the rendering issue.~~
~~- [C][Q] Redesign the **Table of Contents** on the **Data Formats** page—it currently takes up roughly a third of the screen width while only remaining visible in the initial scrollable section. Replace it with a more space-efficient or persistent layout. grill the user on this change.~~

### Batch 5.b — Assessment Builder UI/UX Overhaul *(Model: Hydrogen — High)*
- [C] Improve the **Assessment Builder** UI/UX across both **desktop and mobile** views, refactoring into shared components where appropriate.

### Batch 6.b — Quick Start Page & Content-Page Convention *(Model: Hydrogen — High)*
- [A][Q] Add a **"Quick Start"** page that walks through the app's available features and how to use them, including screenshots and formatted to match existing pages. Also address: should we define a reusable layout/convention for content-only pages to support future pages like **"About Us"** and **"Changelog"**? *(Establish the convention only if warranted; do not build those future pages yet.)*

### Batch 7.b — Audio & Video Player Controls & Visual Alignment *(Model: Hydrogen — Medium)*
- [A] Allow clicking the **elapsed time** readout in audio and video players to toggle between **elapsed time** and **time remaining**.
- [I] Match the slider thumb/dot styling between the **seek bar** and the **volume bar** in audio and video players.
- [I][C] Fix the **maximize button** in the video player controls: it currently maximizes the native viewer container (duplicating the maximize button at the top of the native viewer). Change it to maximize **the video itself to fullscreen**, and update its icon to a **4-corner fullscreen arrow** to distinguish it from the viewer header's 2-corner expand icon.
- [Q] Assess whether the current audio and video player UI clashes with the rest of the app's design language and visual identity, and propose a better-fitting alternative if so.

### Batch 8.b — Native File Viewer Overhaul Plan *(Model: Neon Orchestrator — Medium)*
- [I][C][Q] Our native file viewer has recurring reliability issues and lacks native support for many common file types. Dedicate this batch to walking through a ground-up **overhaul plan** for the native file viewer feature before implementation *(supersedes Batches 1.a and 4.a)*.