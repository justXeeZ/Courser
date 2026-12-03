## Goals
1. [x] Finish the ongoing audit and final polish
2. [x] Export/import courses containing uploaded files as a `.zip` archive with a defined hierarchy (`course.json` referencing attached files, keeping the 50 MB JSON limit on `course.json`, no legacy base64 backward compatibility; assessments stay as `.assessment.json`)
3. [ ] Let the user be able to edit notes, and allow note blocks to render LaTeX
4. [ ] Prepare Google Drive folders for the premade courses
5. [ ] Add tutorial pop-up cards through out the whole app
6. [ ] Implement optional login for sync through Google (oauth for progress sync & user's google drive for their personal files hosting)
7. [ ] Add support for Arabic translation, with English being the default display language
8. [ ] `Scheduler` _New Feature_
9. [ ] `Stacks` _New Feature_
10. [ ] Update app's logo (_and potentially change our brand name_)
11. [ ] Continue fixing bugs and design inconsistencies

## PM notes
_[I] Issue . [C] Change . [B] Bug . [A] Add . [Q] Question to agent_
- [C] make supplement nodes bg on hover darker to match the bg change from lighter to darker in chapters and sublessons nodes
- [I] in assessments, when a filter (e.g. unsolved) is applied and doesn't have any entries, the container should display the empty dashed container with the text "No [unsolved] questions" similar to the container of "No materials attached to this supplement yet." (use a shared component for empty containers, are you doing that already?)
- [I] the mouse indicator doesn't change to pointer when hovering over links in custom fields in supplement drawers
- [C] in supplements custom fields in supplement drawers, the link custom field title shouldn't get underlined when hovering over the field, only the link
- [Q] make link underlines on hover dotted instead of straight underlines globally (in supplement custom fields links, in materials external sources and all other links), so how should idle links appear? this change adds personality to the app, but does it improve UX?  
- [I] there's a wierd one-button-width gab between moveup and movedown buttons in edit mode
- [I] the tab button doesn't navigate in the correct order in added material edit container and added custom fields edit container (how the container fields are displayed SHOULD NOT change in both desktop and mobile views)
- [A] from now on, test changes against tablet view widths as well (you are doing that already aren't you?)
- [B] when making edits to course, and clicking the back button, then clicking "Discard Edits" from the modal, the "404 -- Page Not Found, Back to All Courses" container shows instead of just returning to the course, and an extra "Courser/" is injected to the link. same bug behavior happens when clicking "Save and Leave" button plus it doesn't even save
- [I] the expandable tool bar in course view in mobile view has quite large gabs between the tool's buttons, which results in the tool bar expanding into a new line
- [I] the buttons in confirm leave from course edit modal can fit in one line in mobile view, they still span 2 lines, fix that with keeping the desktop view untouched
- [C] change the LLM prompt in data formats page to order the AI to put the generated JSON course in a JSON file instead of dumping it in the chat
- [C] make the JSON and code blocks in data formats page (and globally) color coded like in text editors (this is just a semantic UI change)
- [C] in course cards in course catalogue page, the delete button gits a bg on hover, which doesn't match its sibling edit and book mark buttons, keeping the change of the icon's color is enough. this raises a question, the current behavior of this specific delete button is because it's a shared component, and this is its behavior across all instances including in course edit mode right? why the edit and bookmarks buttons don't have that bg change on hover as well? aren't they shared components?? what's better for code quality and hygiene, should these 3 buttons be shared components or copied jsx because they are slightly different from their siblings in course edit mode??
- [A] add a category of "Playlist" in materials categories and give it the current red fill of the category "Course", choose another color for course, and switch between the colors of "Video" and "Audio" categories. make sure these changes reflect in all instances where these categories appear
- [A] add custom scroll bars globally in our app, to overwrite the browser's scroll bar which might break our proprietary design cohesion
- [C] assessment modal window should have a fixed height instead of an elastic height that changes according to the modal's amount of content, the modal height change when navigating between questions can be distracting 

* [C] Improve some modal windows (e.g. material view video player controls, audio visualizer and controls in material view audio player, misleading text about disabling hints checking answers "until" submission in exam assessment modal window)
* [A] pptx and docx and other important formats do not play natively in the material viewer, we need to add support for them
* [I] a lot of PDFs don't load in the native viewer
* [I][Q] Quick flicker when hovering over "Data Formats" link (are there hover triggers fighting over this link?)
* [I] arrow design mismatch between "All Courses", "Data Formats" and "All Courses" from data formats page
* [C] "Course" category in material categories have a good orange color in darkmode, but it's light mode orange is more of red and competes with "Playlist" red
* [I] very small gaps between collapsible tool bar buttons in mobile view compared to the gap between the bookmark button and collapse/uncollapse button, the gaps should be unified, the gap between bookmark and collapse buttons is the superior
* [C] the "include uploaded material" checkbox should be removed when there are no uploaded materials

## better PM notes

_[I] Issue · [C] Change · [B] Bug · [A] Add · [Q] Question to agent_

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

### Batch 1 — Material Viewer Playback & PDF Loading Bugs *(Model: Hydrogen — High)*
- [B] Fix playback failures in the material viewer for `.m4a` and other common audio formats, as well as audio-only `.mp4` files that currently fail to play.
- [B] Investigate and fix why many PDFs fail to load inside the in-app material viewer (that currently uses the browser's native pdf viewer) even though the exact same PDF files open normally when viewed directly in the browser's native PDF viewer.

### Batch 2 — Material Viewer Player UI Cohesion *(Model: Hydrogen — High)*
- [C][A] Redesign the **material viewer video and audio players** for visual and functional cohesion:
  1. **Video player:** Unify the currently fragmented controls (in-player controls, external speed controls, and scattered keyboard shortcut tooltips) into one clean, cohesive control layout that matches the app's design principles.
  2. **Audio player:** Polish and unify the audio playback controls so they feel integrated and consistent with the rest of the viewer UI, and add an Audio visualizer. 

### Batch 3 — UI Polish, Layout & Conditional Controls *(Model: Hydrogen — Medium)*
- [I][Q] Fix the quick visual flicker when hovering over the **"Data Formats"** link. Answer briefly: are multiple hover triggers or styles competing on this link?
- [I] Unify the arrow icon design across the **"All Courses"** link, the **"Data Formats"** link, and the **"All Courses"** back link on the Data Formats page so they match consistently.
- [C] Adjust the **light-mode** color of the `"Course"` material category to a clearer orange so it no longer looks reddish or competes visually with `"Playlist"` red (keep its current dark-mode orange untouched).
- [I] In **mobile view**, unify the spacing between buttons inside the collapsible toolbar—currently the gaps between tool buttons are too tight compared to the gap between the bookmark button and the collapse/expand button. Match all toolbar button gaps to that wider bookmark-to-collapse spacing.
- [C] Hide or omit the **"Include uploaded material"** checkbox whenever there are no uploaded materials available.
- [I][Q] buttons text in "Unsaved changes
" modal in mobile view is small compared to other modals button text in mobile view. this behaviour shouldn't happen because these buttons should be a shared reusable component, investigate the truthness of this assumption. is there a specific change concerning this specific modal?
- [C] Fix the misleading text in the **exam assessment modal** regarding disabling hints and checking answers "until" submission so it accurately reflects the actual exam behavior.
- [C] Refine the **Upload** state layout of the added material edit container for both desktop and mobile views:
  1. **Desktop view:** Move the `"Expected for [category]: ..."` file-format tip inside the `"Drag & drop a file here, or choose from your computer"` container—use your design experience to place it somewhere natural that doesn't feel out of place.
  2. **Mobile view:** Figure out a cleaner alternative layout for the bottom section of the added material edit container so the controls and file-format tip feel balanced and cohesive.

### Batch 4 — Extensible Document Format Support *(Model: Neon Orchestrator — Medium)*
- [A][Q] Add in-app viewing support for `.pptx`, `.docx`, and other common document formats through a general, extensible viewer architecture rather than brittle one-off special cases. **Plan first before coding:** since browsers do not render Office formats natively and this app is strictly local-first/offline, propose the cleanest extensible architecture (including bundle-size trade-offs and graceful fallbacks for unsupported formats) and wait for approval.
