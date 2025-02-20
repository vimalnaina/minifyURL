

import { redirect } from "next/navigation";

export default async function Page({
    params,
  }: {
    params: Promise<{ id: string }>
  }) {

    const id = (await params).id;

    const data = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/shortUrl/${id}`)

    const url = await data.json();

    console.log("URL", url)

    if(url){
        return redirect(url.long_url)
    } else {
        return redirect("/")
    }
}
