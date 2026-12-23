export function needsPremium(isAdmin: boolean, premiumPaid: boolean) {
  return !isAdmin && !premiumPaid;
}

export function isFreeMemberPage(pathname: string) {
  return pathname.replace(/\/+$/, "") === "/browse";
}
