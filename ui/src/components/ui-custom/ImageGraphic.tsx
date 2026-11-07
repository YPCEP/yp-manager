import { VStack } from "@/components/ui-custom/Flex";
import Image from "next/image";

const ImageGraphic = ({ src, alt }: { src: string; alt: string }) => {
  return (
    <VStack className="bg-light rounded-lg">
      <div className="relative h-68 my-auto">
        <Image
          src={src}
          alt={alt}
          fill
        />
      </div>
    </VStack>
  );
};

export { ImageGraphic };
