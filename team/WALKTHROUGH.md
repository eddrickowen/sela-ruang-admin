# Hand over a sale without sharing a WhatsApp login

**Sela team workspace · v0.7.0**

These screenshots come from two separate browser sessions using fictional customer data. [Set up the private server](./README.md) to try the workflow.

## 1. Alya shares a pickup request

Alya uses her own number for sales. She pastes the customer's work request, attaches the label and adds a note for the team. She groups both entries under **Pickup · NS-1042** and creates **Verify pickup with warehouse**. The task keeps links to the label and the note.

![Team inbox showing the shared label, an internal note and a task with two linked messages](./docs/team.png)

## 2. Rani takes the handover on a phone-sized screen

Rani opens **Incoming** and reviews what will change. Accepting transfers the open task and responsibility for follow-up. She checks with the warehouse, marks the task done and saves a reply for Alya.

| Check the handover | Prepare the reply |
| --- | --- |
| ![Incoming handover with task, deadline, account owner, accept and decline actions](./docs/incoming.png) | ![Shared chat showing the customer request, internal note and Rani's reply draft](./docs/phone.png) |

## 3. Alya reviews the suggested reply

Alya checks the customer number and text. She can copy the reply, open WhatsApp and send it herself. She can record a failed attempt or confirm that she sent it. The browser test checked the destination without opening WhatsApp or sending a message.

![Owner review panel with recipient, prepared reply, copy button, WhatsApp link and manual result controls](./docs/owner.png)

## 4. Either teammate can find the work later

Search for the task, customer, order reference or attachment. A task link opens its source chat and highlights the task for an employee who still has access. Removing access blocks the link and file requests. Previously downloaded copies remain on the recipient's device.

[Team setup and limits](./README.md) · [Standalone v0.6.4 demo with simulated accounts](https://eddrickowen.github.io/sela-ruang-admin/v0.6.4/)
