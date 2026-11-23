const preview = new URLSearchParams(window.location.search).get("preview");
if (
  window.location.pathname === "/campaign" &&
  new URLSearchParams(location.search).has("battle")
) {
  void import("./board/opening-board").then(({ startOpeningBoard }) =>
    startOpeningBoard(),
  );
} else if (preview === "board" || window.location.pathname === "/practice") {
  void import("./board/board-preview").then(({ startBoardPreview }) =>
    startBoardPreview(),
  );
} else if (
  import.meta.env.DEV &&
  (preview === "create-player" || preview === "home" || preview === "campaign")
) {
  void import("./preview/player-preview").then(({ startPlayerPreview }) => {
    startPlayerPreview(preview);
  });
} else {
  void import("./main");
}
