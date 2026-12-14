# Attendance, outcomes and photos

In **Manage events**, select the event's attendance and completion section. Only its individual host or authorized organization managers can record attendance. The event must be approved, have ended and remain unfinalized. Canceled events cannot be completed.

1. Mark each registered volunteer present or absent. Exclude withdrawals. For present volunteers, leave service minutes blank if unknown or enter a positive whole number up to the scheduled duration or 10,080 minutes, whichever is shorter. Absences record zero.
2. Write a 10–2,000 character outcome summary. Include only results the organizer can support. Photos are optional.
3. Choose whether to issue certificates. Finalization requires attendance for every active registration and locks the report and attendance. Only present volunteers receive certificates when selected.
4. Volunteers can check their own record under **My activities**. A certificate records participation and carries no accreditation. Browser print or PDF support depends on the device. Keep attendance exports private.

## Before and after evidence

Use site photos without identifiable people, private documents, addresses or sensitive location data. Confirm permission to share them with registered volunteers. Each slot accepts one external HTTPS link or one private image. An external service controls access to linked files. Never share credentials or temporary signed URLs.

The optional upload interface uses `VITE_ENABLE_PRIVATE_EVIDENCE=true`. It accepts JPEG, PNG or WebP up to 5 MiB, checks the file signature and decodes the image, then creates a JPEG copy up to 2,048 pixels on the long edge without the original file metadata. Inspect the picture itself for private content. The interface requests private previews with the signed-in session.

The private `eclean-event-evidence` bucket uses `<event-id>/before` and `<event-id>/after`. Authorized hosts can add or remove drafts after an eligible event ends and before completion. Remove an existing draft before replacing it or supplying a link in that slot. After completion, hosts and registered participants can view the finalized evidence under the storage policies. Direct edits and deletion of finalized private evidence are denied.

Migrations 07–09 already include optional records and the storage policies for both host types. Do not replay SQL from draft PR #13. Verify actual upload, preview, removal, finalization and denied access with disposable images on the target environment before enabling uploads broadly. See [private media verification](private-media.md) for the transfer procedure and evidence.
